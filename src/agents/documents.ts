import { createCanvas } from "@napi-rs/canvas";
import ExcelJS from "exceljs";
import type { PDFPageProxy } from "pdfjs-dist";
import { unpacksWithin } from "./unzip";

/* Turns attachments into numbered lines, so the reader can say exactly where a
   value came from and code can check that it really is there. */

export type Attachment = { name: string; bytes: Uint8Array };
/** Position on a page, in percent of the page's width and height. */
export type Box = { page: number; x: number; y: number; w: number; h: number };
export type Line = { n: number; text: string; box?: Box };

export type ReadDoc = { id: string; name: string } & (
  | { kind: "text"; pages: number; lines: Line[]; /** Pages that are only a picture, so nothing on them was read. */ pictures: number[] }
  | { kind: "scan"; pages: number; images: Uint8Array[] }
  | { kind: "sheet"; lines: Line[]; cells: Map<number, Record<string, string>>; columns: string[] }
  | { kind: "unreadable"; reason: string }
);

/** The broker's email as numbered lines, so it can be a source like any attachment. */
export const mailDoc = (email: { subject: string; body: string }) => ({
  id: "email", name: "Email", kind: "text" as const, pages: 0, pictures: [], lines: [`Subject: ${email.subject}`, ...email.body.split("\n")].flatMap((text, i): Line[] => (text.trim() ? [{ n: i + 1, text }] : [])),
});

const MAX_PAGES = 30;
/* Uploads come from anyone, and a small file can ask for a lot of memory. */
const MAX_SIDE = 2500; // pixels on the longest side of a drawn page
const MAX_IMAGE = 40_000_000; // pixels in a picture inside a PDF
const MAX_UNPACKED = 30 * 1024 * 1024;
/** Characters of text, for one document and for a whole file. Beyond this the models get slow and unreliable. */
const MAX_TEXT = { document: 100_000, all: 200_000 };
const slug = (name: string, i: number) => name.toLowerCase().replace(/\.[a-z]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || `doc-${i + 1}`;

const loadPdf = async (bytes: Uint8Array) => {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return getDocument({ data: new Uint8Array(bytes), verbosity: 0, maxImageSize: MAX_IMAGE }).promise;
};

/** One page as a picture, for scans and for showing the source on screen. */
export async function renderPage(bytes: Uint8Array, page: number, scale = 2): Promise<Uint8Array> {
  const pdf = await loadPdf(bytes);
  const p = await pdf.getPage(page);
  const full = p.getViewport({ scale: 1 });
  const viewport = p.getViewport({ scale: Math.min(scale, MAX_SIDE / Math.max(full.width, full.height)) });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await p.render({ canvas: canvas as never, viewport }).promise;
  return canvas.toBuffer("image/png");
}

const hasPicture = async (page: PDFPageProxy) => {
  const { OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { fnArray } = await page.getOperatorList();
  return [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject].some((op) => fnArray.includes(op));
};

async function readPdf(bytes: Uint8Array) {
  const pdf = await loadPdf(bytes);
  if (pdf.numPages > MAX_PAGES) return { kind: "unreadable" as const, reason: `It has ${pdf.numPages} pages; the limit is ${MAX_PAGES}.` };
  const lines: Line[] = [];
  const pictures: number[] = [];
  for (let page = 1; page <= pdf.numPages; page++) {
    const p = await pdf.getPage(page);
    const { width, height } = p.getViewport({ scale: 1 });
    const words = (await p.getTextContent()).items.flatMap((item) => {
      if (!("str" in item) || !item.str.trim()) return [];
      const size = item.height || Math.abs(item.transform[3]);
      return [{ text: item.str.trim(), x: item.transform[4], top: height - item.transform[5] - size, w: item.width, h: size }];
    });
    if (!words.length && await hasPicture(p)) pictures.push(page);
    // Words that share a height on the page are one line; wide gaps are table columns,
    // and pieces that touch are one word, split by a joined letter such as "fi".
    const rows: (typeof words)[] = [];
    for (const word of words.sort((a, b) => a.top - b.top || a.x - b.x)) {
      const row = rows.find((r) => Math.abs(r[0].top + r[0].h / 2 - (word.top + word.h / 2)) < Math.max(3, word.h * 0.4));
      if (row) row.push(word); else rows.push([word]);
    }
    for (const row of rows) {
      row.sort((a, b) => a.x - b.x);
      const text = row.reduce((s, w, i) => (i === 0 ? w.text : `${s}${w.x - (row[i - 1].x + row[i - 1].w) > 9 ? " | " : w.x - (row[i - 1].x + row[i - 1].w) < 0.8 ? "" : " "}${w.text}`), "");
      const x = row[0].x;
      const top = Math.min(...row.map((w) => w.top));
      const right = Math.max(...row.map((w) => w.x + w.w));
      const bottom = Math.max(...row.map((w) => w.top + w.h));
      const pct = (v: number, of: number) => Math.round((v / of) * 10_000) / 100;
      lines.push({ n: lines.length + 1, text, box: { page, x: pct(x, width), y: pct(top, height), w: pct(right - x, width), h: pct(bottom - top, height) } });
    }
  }
  if (lines.reduce((n, l) => n + l.text.length, 0) < 40) {
    const images = [];
    for (let page = 1; page <= pdf.numPages; page++) images.push(await renderPage(bytes, page));
    return { kind: "scan" as const, pages: pdf.numPages, images };
  }
  return { kind: "text" as const, pages: pdf.numPages, lines, pictures };
}

const show = (value: ExcelJS.CellValue): string => {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("result" in value) return show(value.result as ExcelJS.CellValue);
    if ("richText" in value) return value.richText.map((t) => t.text).join("");
    if ("text" in value) return String(value.text);
    return "";
  }
  return String(value).trim();
};

async function readSheet(bytes: Uint8Array) {
  if (!unpacksWithin(bytes, MAX_UNPACKED)) return { kind: "unreadable" as const, reason: "The spreadsheet is damaged or too large to open." };
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes as unknown as ArrayBuffer);
  // The schedule is the sheet with the most filled rows.
  const sheet = book.worksheets.toSorted((a, b) => b.actualRowCount - a.actualRowCount)[0];
  if (!sheet?.actualRowCount) return { kind: "unreadable" as const, reason: "The spreadsheet is empty." };
  const cells = new Map<number, Record<string, string>>();
  const columns = new Set<string>();
  sheet.eachRow((row, n) => {
    const filled: Record<string, string> = {};
    row.eachCell((cell) => {
      const text = show(cell.value);
      if (!text) return;
      const letter = cell.address.replace(/\d+/, "");
      filled[letter] = text;
      columns.add(letter);
    });
    if (Object.keys(filled).length) cells.set(n, filled);
  });
  const lines = [...cells].map(([n, filled]) => ({ n, text: Object.entries(filled).map(([c, v]) => `${c}=${v}`).join(" | ") }));
  const order = [...columns].sort((a, b) => a.length - b.length || a.localeCompare(b));
  return { kind: "sheet" as const, lines, cells, columns: order };
}

export async function readDocuments(files: Attachment[]): Promise<ReadDoc[]> {
  const used = new Set<string>(["email"]); // the email has its own place among the documents
  const docs = await Promise.all(files.map(async (file, i): Promise<ReadDoc> => {
    let id = slug(file.name, i);
    if (used.has(id)) id = `${id}-${i + 1}`;
    used.add(id);
    const base = { id, name: file.name };
    try {
      if (/\.pdf$/i.test(file.name)) return { ...base, ...(await readPdf(file.bytes)) };
      if (/\.xlsx$/i.test(file.name)) return { ...base, ...(await readSheet(file.bytes)) };
      return { ...base, kind: "unreadable", reason: "Only PDF and .xlsx files can be read." };
    } catch {
      return { ...base, kind: "unreadable", reason: "The file is damaged or password-protected." };
    }
  }));
  // Never read part of a document: what was cut could be the claim that matters.
  let total = 0;
  return docs.map((doc): ReadDoc => {
    if (!("lines" in doc)) return doc;
    const size = doc.lines.reduce((n, l) => n + l.text.length, 0);
    if (size > MAX_TEXT.document || total + size > MAX_TEXT.all) return { id: doc.id, name: doc.name, kind: "unreadable", reason: "It has too much text for Iris to read reliably." };
    total += size;
    return doc;
  });
}

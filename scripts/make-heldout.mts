/* Writes the held-out test files. Run with: pnpm heldout */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { chromium } from "playwright";
import { HELDOUT, type Loc, type Spec } from "../evaluation/definitions.ts";

const OUT = join(import.meta.dirname, "../evaluation/files");
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dmy = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return `${String(d).padStart(2, "0")}-${MONTHS[m - 1]}-${y}`; };
const mdy = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const yn = (v: boolean | null) => (v === null ? "" : v ? "Yes" : "No");
const CSS = `<meta charset="utf-8"><style>@page{size:Letter;margin:0}body{margin:0;padding:48px 52px;font:12px/1.5 Arial,sans-serif;color:#111}h1{font-size:17px}h2{font-size:13px;margin:22px 0 6px;background:#eee;padding:3px 6px}table{width:100%;border-collapse:collapse;font-size:11px}td,th{border-bottom:1px solid #bbb;padding:5px 6px;text-align:left;font-weight:400}th{color:#555}.q{margin:5px 0}.q b{font-weight:400;color:#555}</style>`;
const table = (head: string[], rows: string[][]) => `<table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
const line = (q: string, a: string) => `<p class="q"><b>${q}:</b> ${esc(a)}</p>`;

const about = (s: Spec) => `<h2>Section 1. The insured</h2>${line("Full legal name", s.insured)}${line("Business activity", s.business)}${line("Coverage to begin", dmy(s.start))}
  <h2>Section 2. Liability exposure</h2>${line("Total sales for the last fiscal year", usd(s.revenue))}${line("Total payroll for the last fiscal year", s.payroll === null ? "" : usd(s.payroll))}${line("Any work outside the United States?", "No")}`;
const losses = (s: Spec) => (s.claims!.length ? table(["Loss date", "Description", "Paid to date", "State of claim"], s.claims!.map(([d, c, p]) => [mdy(d), c, usd(p), "Closed"])) : "<p>We confirm that no losses have been reported on this account in the past five years.</p>");
const schedule = (s: Spec) => {
  const wiring = s.locs.some((l) => l.rewired);
  return table(["No.", "Premises", "Address", "Occupied as", "Sum insured", "Year built", "Last re-roofed", "Floor area", "Sprinklers", ...(wiring ? ["Electrics renewed"] : [])],
    s.locs.map((l, i) => [String(i + 1), l.name, `${l.street}, ${l.city}, ${l.state} ${l.zip}`, l.use, usd(l.value), String(l.built ?? "not known"), String(l.roof ?? "not known"), `${l.area.toLocaleString("en-US")} sq ft`, yn(l.spr) || "not stated", ...(wiring ? [String(l.rewired ?? "")] : [])]));
};

async function sheet(path: string, name: string, rows: (string | number | null)[][]) {
  const book = new ExcelJS.Workbook();
  const ws = book.addWorksheet(name);
  ws.addRows(rows);
  await book.xlsx.writeFile(path);
}
const full = (l: Loc) => `${l.street}, ${l.city}, ${l.state} ${l.zip}`;
const sum = (s: Spec, by = 1) => s.locs.reduce((n, l) => n + l.value, 0) / by;

rmSync(OUT, { recursive: true, force: true });
const browser = await chromium.launch();
for (const s of HELDOUT) {
  const dir = join(OUT, s.id);
  mkdirSync(dir, { recursive: true });
  const page = await browser.newPage();
  const names: string[] = [];
  const pdf = async (name: string, title: string, body: string) => { await page.setContent(`${CSS}<h1>${title}</h1>${body}`); await page.pdf({ path: join(dir, name), format: "Letter", printBackground: true }); names.push(name); };
  const xlsx = async (name: string, tab: string, rows: (string | number | null)[][]) => { await sheet(join(dir, name), tab, rows); names.push(name); };

  if (s.layout === "one-document") {
    await pdf("Submission pack.pdf", "Insurance submission pack", `${about(s)}<h2>Section 3. Premises</h2>${schedule(s)}<h2>Section 4. Losses in the past five years, from the current carrier's loss run</h2>${losses(s)}`);
  } else {
    await pdf("Proposal.pdf", "Commercial package proposal", about(s));
    if (s.layout === "pdf-table") await pdf("Premises list.pdf", "List of premises to be insured", schedule(s));
    if (s.layout === "split-values") await xlsx("SOV.xlsx", "SOV", [
      ["Statement of values", s.insured], [], ["#", "Location", "Street", "City", "State", "Zip", "Occupancy", "Year Built", "Roof Updated", "Sq. Ft.", "Sprinklered (Y/N)", "Building Value", "Contents Value", "Total Value"],
      ...s.locs.map((l, i) => { const b = Math.round((l.value * 0.7) / 1000) * 1000; return [i + 1, l.name, l.street, l.city, l.state, l.zip, l.use, l.built, l.roof, l.area, l.spr === null ? null : l.spr ? "Y" : "N", b, l.value - b, l.value]; }),
      ["Totals", null, null, null, null, null, null, null, null, null, null, null, null, sum(s)],
    ]);
    if (s.layout === "thousands") await xlsx("Property schedule.xlsx", "Sheet1", [
      ["Property", "Address", "Use", "Constructed", "Roof", "Area (sf)", "Sprinklers", "Total values ($000)"], ...s.locs.map((l) => [l.name, full(l), l.use, l.built, l.roof, l.area, yn(l.spr), l.value / 1000]), ["Total", null, null, null, null, null, null, sum(s, 1000)],
    ]);
    if (s.layout === "plain-sheet" || s.layout === "claims-sheet") await xlsx("Locations.xlsx", "Locations", [
      ["Name of premises", "Full address", "Occupancy", "Amount of insurance", "Built in", "Re-roofed in", "Size, square feet", "Automatic sprinklers?"], ...s.locs.map((l) => [l.name, full(l), l.use, l.value, l.built, l.roof, l.area, yn(l.spr)]),
    ]);
    if (s.claims && s.layout === "claims-sheet") await xlsx("Loss run.xlsx", "Losses", [[`Loss run for ${s.insured}`], ["Date of loss", "Description", "Total paid", "Status"], ...s.claims.map(([d, c, p]) => [mdy(d), c, p, "Closed"])]);
    else if (s.claims) await pdf("Loss run.pdf", `Carrier loss run: ${esc(s.insured)}`, losses(s));
  }
  await page.close();
  writeFileSync(join(dir, "email.json"), `${JSON.stringify({ from: "Sam Whitlock, Whitlock Brokers", address: "sam@whitlock.example", subject: `${s.insured} submission`, body: `Hello,\n\n${s.email}\n\nSam Whitlock\nWhitlock Brokers`, attachments: names }, null, 2)}\n`);
}
await browser.close();
console.log(`Wrote ${HELDOUT.length} held-out submissions`);

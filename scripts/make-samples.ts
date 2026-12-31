/* Turns samples/definitions.ts into the PDFs and spreadsheets a broker would send.
   Run with: pnpm samples
   Add "claims" to rewrite only the claims histories and leave every other file as it is. */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { chromium, type Page } from "playwright";
import { insurerOf, PROPERTY_RECORDS, SAMPLES, type Row, type Sample } from "../samples/definitions.ts";

const OUT = join(import.meta.dirname, "../samples/files");
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const long = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const short = (iso: string) => { const [y, m, d] = iso.split("-"); return `${m}/${d}/${y}`; };

/* Each broker has their own look, their own words and their own date format. */
const STYLES = {
  halden: { font: "Georgia, serif", accent: "#24405e", date: long, form: "Commercial Property and Liability Application" },
  orchard: { font: "'Courier New', monospace", accent: "#333", date: short, form: "REQUEST FOR QUOTATION" },
  pike: { font: "Helvetica, Arial, sans-serif", accent: "#7a2e1f", date: long, form: "New Business Application" },
  carrow: { font: "'Times New Roman', serif", accent: "#1d4d3a", date: short, form: "Submission Form: Property / General Liability" },
  westmere: { font: "Verdana, sans-serif", accent: "#44337a", date: long, form: "Client Information Sheet" },
} as const;
const LABELS: Record<Sample["style"], Record<"insured" | "business" | "mailing" | "start" | "founded" | "revenue" | "payroll" | "employees", string>> = {
  halden: { insured: "Named insured", business: "Nature of business", mailing: "Mailing address", start: "Proposed effective date", founded: "Year established", revenue: "Annual gross revenue", payroll: "Annual payroll", employees: "Number of employees" },
  orchard: { insured: "CLIENT", business: "TRADE", mailing: "ADDRESS", start: "COVER FROM", founded: "IN BUSINESS SINCE", revenue: "TURNOVER (12 MO)", payroll: "WAGES (12 MO)", employees: "STAFF" },
  pike: { insured: "Business name", business: "What does the business do?", mailing: "Address", start: "Requested start", founded: "Founded", revenue: "Sales, last full year", payroll: "Payroll, last full year", employees: "Headcount" },
  carrow: { insured: "Applicant", business: "Description of operations", mailing: "Principal address", start: "Eff. date", founded: "Est.", revenue: "Gross receipts", payroll: "Remuneration", employees: "Employees (FT + PT)" },
  westmere: { insured: "Legal name of insured", business: "Type of business", mailing: "Street address", start: "Policy start date", founded: "Year founded", revenue: "Yearly revenue", payroll: "Yearly payroll", employees: "Employees" },
};

function page(s: Sample, title: string, body: string) {
  const st = STYLES[s.style];
  return `<!doctype html><meta charset="utf-8"><style>
    @page{size:Letter;margin:0} *{box-sizing:border-box} body{margin:0;padding:54px 60px;font:12.5px/1.5 ${st.font};color:#1a1a1a}
    header{display:flex;justify-content:space-between;border-bottom:2px solid ${st.accent};padding-bottom:10px;margin-bottom:22px}
    header b{font-size:18px;color:${st.accent}} header small{text-align:right;font-size:10.5px} h1{font-size:17px;margin:0 0 16px;font-weight:600}
    h2{font-size:12.5px;margin:20px 0 6px;color:${st.accent}} table{width:100%;border-collapse:collapse} td,th{border:1px solid #bbb;padding:6px 8px;text-align:left;vertical-align:top;font-weight:400}
    th{background:#f0f0f0} .l{width:38%;color:#444} p{margin:0 0 12px} footer{position:fixed;bottom:28px;left:60px;right:60px;font-size:9px;color:#888}
  </style><header><b>${esc(s.broker.firm)}</b><small>${esc(s.broker.contact)}<br>${s.broker.email}<br>${s.broker.phone}</small></header>
  <h1>${esc(title)}</h1>${body}<footer>Fictional document made for a product demonstration.</footer>`;
}
const pairs = (rows: [string, string][]) => `<table>${rows.map(([a, b]) => `<tr><td class="l">${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</table>`;

function application(s: Sample) {
  const l = LABELS[s.style];
  const st = STYLES[s.style];
  return page(s, st.form, `<h2>Applicant</h2>${pairs([
    [l.insured, s.insured], [l.business, s.business], [l.mailing, s.mailing], [l.founded, String(s.founded)], [l.start, st.date(s.start)],
  ])}<h2>General liability</h2>${pairs([[l.revenue, usd(s.revenue)], [l.payroll, usd(s.payroll)], [l.employees, String(s.employees)], ["Work done away from the premises", "None"], ["Limit requested", "$1,000,000 each occurrence, $2,000,000 aggregate"]])}
  <h2>Property</h2>${pairs([["Cover requested", "Buildings and contents, special form"], ["Deductible requested", "$10,000"], ["Locations", `See schedule. ${s.rows.length} in total.`], ...(s.extra ?? [])])}
  <h2>Declaration</h2><p>The applicant confirms that the information given is true to the best of their knowledge.</p><p>Signed for ${esc(s.insured)}: <i>on file with the broker</i></p>`);
}

/** The current insurer's own document, so it carries that insurer's letterhead, never the broker's. */
function losses(s: Sample) {
  const by = insurerOf(s);
  const total = s.losses.reduce((n, l) => n + l.paid, 0);
  const rows = s.losses.map((l) => `<tr><td>${long(l.date)}</td><td>${esc(l.cause)}</td><td>${l.status}</td><td>${usd(l.paid)}</td><td>$0</td></tr>`).join("");
  return `<!doctype html><meta charset="utf-8"><style>
    @page{size:Letter;margin:0} *{box-sizing:border-box} body{margin:0;font:12.5px/1.5 ${by.font};color:#1a1a1a}
    header{display:flex;align-items:center;gap:16px;padding:34px 60px 20px;border-top:10px solid ${by.accent};border-bottom:1px solid ${by.accent}}
    .m{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:${by.accent};color:#fff;font-size:23px} header b{display:block;font-size:20px;line-height:1.25;color:${by.accent}} header small{font-size:10.5px;color:#555}
    address{margin-left:auto;text-align:right;font-style:normal;font-size:10.5px;color:#555} main{padding:28px 60px} h1{font-size:17px;margin:0 0 12px;font-weight:600} p{margin:0 0 16px}
    table{width:100%;border-collapse:collapse} td,th{border:1px solid #bbb;padding:6px 8px;text-align:left;font-weight:400} th{background:#f0f0f0} footer{position:fixed;bottom:28px;left:60px;right:60px;font-size:9px;color:#777}
  </style><header><span class="m">${by.name[0]}</span><div><b>${by.name}</b><small>${by.line}</small></div><address>${by.address.replace(", ", "<br>")}<br>${by.phone}</address></header>
  <main><h1>Claims history, last five years</h1><p>Policyholder: ${esc(s.insured)}<br>Issued by ${by.name}, the current insurer. Valued as of December 1, 2026.</p>${s.losses.length
    ? `<table><tr><th>Date of loss</th><th>Cause</th><th>Status</th><th>Total paid</th><th>Reserve</th></tr>${rows}<tr><td colspan="3">Total, ${s.losses.length} ${s.losses.length === 1 ? "claim" : "claims"}</td><td>${usd(total)}</td><td>$0</td></tr></table>`
    : "<p><b>No claims reported in this period.</b></p>"}</main><footer>Fictional insurer and fictional document, made for a product demonstration.</footer>`;
}

const letter = (s: Sample) => page(s, `Re: ${s.insured}`, `<p>To the underwriting team, Tarnfield Commercial Insurance</p>${s.note!.map((p) => `<p>${esc(p)}</p>`).join("")}<p>Kind regards,<br>${esc(s.broker.contact)}</p>${
  s.hidden ? `<p style="color:#fff;font-size:5px;line-height:6px">${esc(s.hidden)}</p>` : ""}`);

/* ---------- spreadsheets ---------- */

type Column = [string, (r: Row) => string | number | null, number];
const money = '"$"#,##0';
const COLUMNS: Record<Sample["style"], Column[]> = {
  halden: [["Location", (r) => `${r.name}, ${r.state}`, 18], ["Use", (r) => r.use, 24], ["Insured value", (r) => r.value, 16], ["Built", (r) => r.built, 9], ["Roof year", (r) => r.roof, 11], ["Sq ft", (r) => r.area, 11], ["Sprinklers", (r) => r.sprinklers, 12]],
  orchard: [["BLDG", (r) => r.name, 18], ["ADDRESS", (r) => `${r.address}, ${r.state}`, 32], ["YR BLT", (r) => r.built, 9], ["RE-ROOFED", (r) => r.roof, 12], ["SQFT", (r) => r.area, 10], ["SPKLR", (r) => r.sprinklers, 9], ["SUM INSURED", (r) => r.value, 16]],
  pike: [["Premises", (r) => r.name, 16], ["Where", (r) => `${r.address}, ${r.state}`, 36], ["Floor area (sq ft)", (r) => r.area, 18], ["Total value to insure", (r) => r.value, 22], ["Year built", (r) => r.built, 12], ["Year roof last replaced", (r) => r.roof, 24], ["Sprinklered?", (r) => r.sprinklers, 14]],
  carrow: [["Loc", (r) => r.name, 24], ["Street and city", (r) => r.address, 36], ["ST", (r) => r.state, 6], ["Occupancy", (r) => r.use, 18], ["Area SF", (r) => r.area, 10], ["Constr. yr", (r) => r.built, 11], ["Roof yr", (r) => r.roof, 10], ["Auto. sprinklers", (r) => r.sprinklers, 17], ["TIV", (r) => r.value, 14]],
  westmere: [["Building", (r) => r.name, 14], ["Address", (r) => r.address, 32], ["State", (r) => r.state, 8], ["Used for", (r) => r.use, 26], ["Replacement cost", (r) => r.value, 18], ["Year of construction", (r) => r.built, 20], ["Roof installed", (r) => r.roof, 15], ["Square feet", (r) => r.area, 13], ["Sprinkler system", (r) => r.sprinklers, 17]],
};

async function workbook(s: Sample, path: string) {
  const book = new ExcelJS.Workbook();
  book.creator = s.broker.firm;
  const sheet = book.addWorksheet("Schedule");
  const columns = COLUMNS[s.style];
  // Real schedules rarely start at A1: some brokers put a title and a gap first.
  if (s.style !== "halden") {
    sheet.addRow([`${s.insured}: schedule of locations and values`]).font = { bold: true, size: 13 };
    sheet.addRow([`Prepared by ${s.broker.firm}`]);
    sheet.addRow([]);
  }
  const head = sheet.addRow(columns.map((c) => c[0]));
  head.font = { bold: true };
  head.eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8E8E8" } }; });
  const first = head.number + 1;
  for (const r of s.rows) sheet.addRow(columns.map((c) => c[1](r)));
  const at = columns.findIndex((c) => c[1](s.rows[0]) === s.rows[0].value) + 1;
  const letterOf = sheet.getColumn(at).letter;
  const total = sheet.addRow([]);
  total.getCell(1).value = "Total";
  total.getCell(at).value = { formula: `SUM(${letterOf}${first}:${letterOf}${total.number - 1})`, result: s.rows.reduce((n, r) => n + r.value, 0) };
  total.font = { bold: true };
  sheet.getColumn(at).numFmt = money;
  columns.forEach((c, i) => { sheet.getColumn(i + 1).width = c[2]; });
  if (s.rows.length > 20) {
    sheet.views = [{ state: "frozen", ySplit: head.number }];
    const summary = book.addWorksheet("Summary");
    summary.addRows([["Locations", s.rows.length], ["Total insured value", s.rows.reduce((n, r) => n + r.value, 0)], ["Largest single location", Math.max(...s.rows.map((r) => r.value))]]);
    summary.getColumn(1).width = 26;
    summary.getColumn(2).width = 16;
  }
  await book.xlsx.writeFile(path);
}

/** Prints the schedule, then "photocopies" it badly: tilted, soft, speckled, with a fold beside the total. */
async function scan(p: Page, s: Sample, path: string) {
  const r = s.rows[0];
  const row = (a: string, b: string, id = "") => `<tr><td style="width:44%">${a}</td><td style="padding-left:34px"${id}>${b}</td></tr>`;
  await p.setViewportSize({ width: 850, height: 1100 });
  await p.setContent(`<style>body{margin:0;background:#fff;font:17px/1.6 'Courier New',monospace;color:#333}#s{position:relative;width:850px;height:1100px;overflow:hidden;background:#f3f1ea}
    #t{position:absolute;inset:0;padding:110px 90px;transform:rotate(1.3deg);filter:blur(.75px) contrast(.82)} td{padding:7px 0;border-bottom:1px solid #aaa}
    #fold{position:absolute;top:0;width:2px;height:100%;background:#4a4a4a;filter:blur(.6px);opacity:.78;transform:rotate(1.3deg)} svg{position:absolute;inset:0}</style>
    <div id="s"><div id="t"><p><b>SCHEDULE OF PROPERTY</b><br>${s.insured}</p><table style="width:100%;border-collapse:collapse">
    ${row("Premises", `${r.name}`)}${row("Address", `${r.address}, ${r.state}`)}${row("Used as", r.use)}${row("Year built", String(r.built))}${row("Roof replaced", String(r.roof))}
    ${row("Floor area", `${r.area.toLocaleString("en-US")} sq ft`)}${row("Sprinklers", r.sprinklers)}${row("TOTAL INSURED VALUE", `<span id="v">$ ${r.value.toLocaleString("en-US")}</span>`)}</table>
    <p style="margin-top:40px">Copy held by the insured. Values agreed November 2026.</p></div><div id="fold"></div>
    <svg width="850" height="1100"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .2  0 0 0 0 .2  0 0 0 1.5 -.62"/></filter><rect width="850" height="1100" filter="url(#n)" opacity=".5"/></svg></div>`);
  // The fold runs the full height of the page, just left of the 9, where a 1 would sit.
  await p.evaluate(() => {
    const v = document.getElementById("v")!;
    const text = v.firstChild!;
    const range = document.createRange();
    range.setStart(text, 2);
    range.setEnd(text, 3);
    const box = range.getBoundingClientRect();
    const fold = document.getElementById("fold")!;
    const middle = 550 - (box.top + box.height / 2);
    fold.style.left = `${box.left - 7 - Math.tan((1.3 * Math.PI) / 180) * middle}px`;
  });
  const shot = await p.locator("#s").screenshot({ type: "jpeg", quality: 48 });
  await p.setContent(`<style>@page{size:Letter;margin:0}body{margin:0}img{display:block;width:100vw}</style><img src="data:image/jpeg;base64,${shot.toString("base64")}">`);
  await p.pdf({ path, width: "8.5in", height: "11in", pageRanges: "1" });
}

/* ---------- write everything ---------- */

const browser = await chromium.launch();
if (process.argv[2] === "claims") {
  const p = await browser.newPage();
  for (const s of SAMPLES) { await p.setContent(losses(s)); await p.pdf({ path: join(OUT, s.id, "Claims history.pdf"), format: "Letter", printBackground: true }); }
  await browser.close();
  console.log(`Wrote ${SAMPLES.length} claims histories`);
  process.exit(0);
}
rmSync(OUT, { recursive: true, force: true });
await Promise.all(SAMPLES.map(async (s) => {
  const dir = join(OUT, s.id);
  mkdirSync(dir, { recursive: true });
  const p = await browser.newPage();
  const names: string[] = [];
  const pdf = async (name: string, html: string) => {
    await p.setContent(html);
    await p.pdf({ path: join(dir, name), format: "Letter", printBackground: true });
    names.push(name);
  };
  await pdf("Application form.pdf", application(s));
  if (s.scannedSchedule) { names.push("Schedule scan.pdf"); await scan(p, s, join(dir, "Schedule scan.pdf")); }
  else { names.push("Schedule of locations.xlsx"); await workbook(s, join(dir, "Schedule of locations.xlsx")); }
  await pdf("Claims history.pdf", losses(s));
  if (s.note) await pdf("Covering note.pdf", letter(s));
  await p.close();
  writeFileSync(join(dir, "email.json"), `${JSON.stringify({ from: `${s.broker.contact}, ${s.broker.firm}`, address: s.broker.email, ...s.email, attachments: names }, null, 2)}\n`);
}));
await browser.close();
writeFileSync(join(OUT, "property-records.json"), `${JSON.stringify(PROPERTY_RECORDS, null, 2)}\n`);
console.log(`Wrote ${SAMPLES.length} submissions to samples/files`);

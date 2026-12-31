import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readDocuments, type ReadDoc } from "@/agents/documents";
import { prints, stateIn, toDay, toNumber, toYear, toYes, unitOf } from "@/agents/parse";
import { readSubmission } from "@/agents/reader";
import { assess } from "@/engine/assess";

/* The model is replaced here with answers we choose, including dishonest ones.
   Real accuracy is measured by `pnpm evaluate`. */
const ask = vi.hoisted(() => vi.fn());
vi.mock("@/agents/models", () => ({ ask, PRIMARY: "one", SECOND: "two" }));
beforeEach(() => { ask.mockReset(); });

const text = (id: string, ...lines: string[]): ReadDoc => ({ id, name: `${id}.pdf`, kind: "text", pages: 1, pictures: [], lines: lines.map((t, i) => ({ n: i + 1, text: t })) });
const scan: ReadDoc = { id: "scan", name: "Scan.pdf", kind: "scan", pages: 1, images: [new Uint8Array()] };
const answer = (over = {}) => ({
  insured: { raw: "Acme", at: "form:1" }, business: null, startDate: { raw: "March 1, 2027", at: "form:2" }, revenue: { raw: "$5,000,000", at: "form:3" }, payroll: null,
  industry: "none of these", claims: { historyAttached: true, rows: [], proof: "history:1" }, schedule: null, buildings: [], remarks: [], instructions: [], ...over,
});
const form = text("form", "Insured | Acme", "Start | March 1, 2027", "Revenue | $5,000,000", "Main building | 1 Elm St, Dayton, OH | $4,000,000 | 1990 | 2015 | 20,000 | Yes");
const main = { name: "Main building", address: "1 Elm St, Dayton, OH", use: "Office", isWarehouse: false, value: "$4,000,000", built: "1990", roofYear: "2015", area: "20,000", sprinklers: "Yes", rewired: null, at: "form:4" };
const history = text("history", "Claims history | No claims reported");
const read = (docs: ReadDoc[], body = "Hello", claims: ReadDoc[] = [history]) => readSubmission({ received: "2026-12-29", email: { from: "", subject: "Hi", body }, docs: [...docs, ...claims], trace: [] });

describe("turning print into values", () => {
  it.each([["$9,600,000", 9_600_000], ["$1.2M", 1_200_000], ["340k", 340_000], ["48,000 sq ft", 48_000], ["n/a", null]])("number %s", (raw, want) => expect(toNumber(raw)).toBe(want));
  it.each([["04/01/2027", "2027-04-01"], ["March 1, 2027", "2027-03-01"], ["April 12", null], ["soon", null]])("date %s", (raw, want) => expect(toDay(raw)).toBe(want));
  it.each([["Fully sprinklered", true], ["None", false], ["Y", true], ["partial", null]])("yes or no %s", (raw, want) => expect(toYes(raw)).toBe(want));
  it("units", () => expect(["TIV ($000)", "SOV is in $000s", "Value (000s)", "in millions", "Insured value", "10,000 sq ft", "$1,000"].map(unitOf)).toEqual([1000, 1000, 1000, 1_000_000, 1, 1, 1]));
  it("year", () => expect([toYear("re-roofed 2014"), toYear("20145")]).toEqual([2014, null]));
});

describe("the reader doesn't take the model's word for it", () => {
  it("uses values that really are on the line", async () => {
    ask.mockResolvedValue(answer({ buildings: [main] }));
    const r = await read([form]);
    expect(assess(r.submission).recommendation?.action).toBe("quote");
    expect(r.sources["buildings.p1.roofYear"]).toEqual({ doc: "form", line: 4 });
  });
  it("refuses a value that isn't in the document", async () => {
    ask.mockResolvedValue(answer({ buildings: [{ ...main, roofYear: "2021" }], revenue: { raw: "$7,000,000", at: "form:3" } }));
    const { submission } = await read([form]);
    expect(submission.buildings[0].roofYear).toEqual({ unknown: "uncertain" });
    expect(submission.revenue).toEqual({ unknown: "uncertain" });
    expect(assess(submission).recommendation).toBeNull();
  });
  it("follows a cell that wraps onto the next line, but not a number from another row", async () => {
    const list = text("list", "Main | 1 Elm St, Dayton, | $4,000,000 | 1990 | 2015 | 20,000 sq | Yes", "OH 45402 | ft", "Annex | 2 Elm St, Dayton, | $9,000,000 | 1950 | 1991 | 70,000 sq | No");
    const row = { ...main, address: "1 Elm St, Dayton, OH 45402", area: "20,000 sq ft", at: "list:1" };
    ask.mockResolvedValueOnce(answer({ buildings: [row] })).mockResolvedValueOnce(answer({ buildings: [{ ...row, area: "70,000 sq ft", value: "$9,000,000" }] }));
    expect((await read([form, list])).submission.buildings[0]).toMatchObject({ state: "OH", area: 20_000 });
    expect((await read([form, list])).submission.buildings[0].area).toEqual({ unknown: "uncertain" });
  });
  it("finds the row when the model points at its second line", async () => {
    const list = text("list", "Annex | 2 Elm St, Dayton, | $9,000,000 | 1950 | 1991 | 70,000 sq | No | 2009", "OH 45402 | ft", "Main | 1 Elm St, Dayton, | $4,000,000 | 1990 | 2015 | 20,000 sq | Yes |", "OH 45402 | ft");
    ask.mockResolvedValue(answer({ buildings: [{ ...main, name: "Annex", address: "2 Elm St, Dayton, OH 45402", value: "$9,000,000", built: "1950", roofYear: "1991", area: "70,000 sq ft", sprinklers: "No", rewired: "2009", at: "list:2" }] }));
    expect((await read([form, list])).submission.buildings[0]).toMatchObject({ state: "OH", built: 1950, area: 70_000, sprinklers: false, rewired: true });
  });
  it("refuses a value from a line that doesn't exist", async () => {
    ask.mockResolvedValue(answer({ insured: { raw: "Other Co", at: "form:99" } }));
    expect((await read([form])).submission.insured).toEqual({ unknown: "uncertain" });
  });
  it("treats a missing claims history as missing, not as no claims", async () => {
    ask.mockResolvedValue(answer({ buildings: [main], claims: { historyAttached: false, rows: [] } }));
    expect(assess((await read([form])).submission).gaps).toContainEqual(expect.objectContaining({ id: "claims", result: "blocking" }));
  });
});

describe("spreadsheets", () => {
  const cells = new Map<number, Record<string, string>>([
    [1, { A: "Site", B: "Value", C: "Built", D: "Roof" }], [2, { A: "Dayton, OH", B: "3000000", C: "1990", D: "2015" }], [3, { A: "Akron, OH", B: "2000000", D: "2016" }], [4, { A: "Total", B: "5000000" }], [5, { A: "Values agreed in November" }],
  ]);
  const sheet: ReadDoc = { id: "schedule", name: "My schedule.xlsx", kind: "sheet", columns: ["A", "B", "C", "D"], lines: [], cells };
  const columns = { name: "A", address: null, state: null, use: null, value: "B", built: "C", roofYear: "D", area: null, sprinklers: null, rewired: null };
  const { buildings: _none, ...rest } = answer();
  void _none;
  it.each(["schedule", "My schedule.xlsx"])("copies every row up to the total when the model calls it %s", async (document) => {
    ask.mockImplementation(async ({ reject }) => { const a = { ...rest, schedule: { document, headerLine: 1, columns, warehouseUses: [] } }; expect(reject(a)).toBeNull(); return a; });
    const { submission, discrepancies } = await read([form, sheet]);
    expect(submission.buildings.map((b) => [b.name, b.state, b.value, b.built])).toEqual([["Dayton, OH", "OH", 3_000_000, 1990], ["Akron, OH", "OH", 2_000_000, { unknown: "missing" }]]);
    expect(discrepancies).toEqual([]);
  });
  const inThousands = (title: string, top: string) => ({ ...sheet, cells: new Map<number, Record<string, string>>([[1, { A: top }], [2, { A: "Site", B: title, C: "Built", D: "Roof" }], [3, { A: "Dayton, OH", B: "4850", C: "1990", D: "2015" }], [4, { A: "Total", B: "4850" }]]) }) as ReadDoc;
  it.each([["Total values ($000)", ""], ["TIV", "All values in thousands"], ["Value (000s)", ""]])("converts thousands when the heading is %s", async (title, top) => {
    ask.mockResolvedValue({ ...rest, schedule: { document: "schedule", headerLine: 2, columns, warehouseUses: [] } });
    const r = await read([form, inThousands(title, top)]);
    expect(r.submission.buildings[0].value).toBe(4_850_000);
    expect(r.discrepancies.map((d) => d.about)).toEqual(["Units"]);
  });
  it("doubts tiny values when nothing says they are in thousands", async () => {
    ask.mockResolvedValue({ ...rest, schedule: { document: "schedule", headerLine: 2, columns, warehouseUses: [] } });
    expect((await read([form, inThousands("TIV", "")])).submission.buildings[0].value).toMatchObject({ unknown: "uncertain", readings: [4850, 4_850_000] });
  });
  it("notices when the stated total is wrong", async () => {
    const off: ReadDoc = { ...sheet, cells: new Map(cells).set(4, { A: "Total", B: "9000000" }) };
    ask.mockResolvedValue({ ...rest, schedule: { document: "schedule", headerLine: 1, columns, warehouseUses: [] } });
    expect((await read([form, off])).discrepancies[0].text).toContain("add up to $5,000,000");
  });
});

describe("documents that disagree", () => {
  it.each(["Fire protection | Fully sprinklered throughout", "The building is fully sprinklered."])("catches a contradiction the model never mentioned: %s", async (line) => {
    ask.mockResolvedValue(answer({ buildings: [{ ...main, isWarehouse: true, area: "80,000", sprinklers: "None", at: "list:1" }] }));
    const list = text("list", "Main building | 1 Elm St, Dayton, OH | $4,000,000 | 1990 | 2015 | 80,000 | None");
    const { submission, discrepancies } = await read([text("form", "Insured | Acme", "Start | March 1, 2027", "Revenue | $5,000,000", line), list]);
    expect(submission.buildings[0].sprinklers).toMatchObject({ unknown: "conflict" });
    expect(assess(submission).recommendation).toBeNull();
    expect(discrepancies).toHaveLength(1);
  });
  it.each([["Year established | 1975", 1990], ["Our main building dates from 1975", { unknown: "conflict" }]])("tells the age of the business from the age of a building: %s", async (line, built) => {
    ask.mockResolvedValue(answer({ buildings: [main], remarks: [{ about: "built", building: null, raw: "1975", meaning: "1975", at: "note:1" }] }));
    const got = (await read([form, text("note", line)])).submission.buildings[0].built;
    if (typeof built === "number") expect(got).toBe(built); else expect(got).toMatchObject(built);
  });
  it("uses the claims history when the broker says there were no losses", async () => {
    ask.mockResolvedValue(answer({ buildings: [main], claims: { historyAttached: true, rows: Array.from({ length: 5 }, (_, i) => ({ date: "June 1, 2024", paid: "$100", at: `history:${i + 1}` })) }, remarks: [{ about: "claims", building: null, raw: "no losses", meaning: "none", at: "note:1" }] }));
    const r = await read([form, text("history", ...Array(5).fill("June 1, 2024 | Leak | $100")), text("note", "A great account with no losses")]);
    expect(assess(r.submission).recommendation?.action).toBe("decline");
    expect(r.discrepancies[0].text).toContain("lists 5");
  });
});

describe("scans need two readers who agree", () => {
  const page = { ...main, at: undefined };
  const both = (a: object | null, b: object | null) => {
    ask.mockResolvedValueOnce(answer());
    for (const x of [a, b]) if (x) ask.mockResolvedValueOnce({ lines: [], buildings: [{ ...page, ...x }] }); else ask.mockRejectedValueOnce(new Error("busy"));
  };
  it("accepts what both read, but still tests the amount for a hidden first digit", async () => {
    both({ value: "$9,600,000" }, { value: "$9,600,000" });
    const { submission } = await read([form, scan]);
    expect(submission.buildings[0]).toMatchObject({ roofYear: 2015, value: { readings: [9_600_000, 19_600_000] } });
  });
  it("keeps both answers when they differ", async () => {
    both({ roofYear: "2015" }, { roofYear: "2005" });
    expect((await read([form, scan])).submission.buildings[0].roofYear).toMatchObject({ unknown: "uncertain", readings: [2015, 2005] });
  });
  it("doesn't trust a single reader", async () => {
    both({}, null);
    expect((await read([form, scan])).submission.buildings[0].roofYear).toEqual({ unknown: "uncertain" });
  });
  it("reports a scan nobody could read", async () => {
    both(null, null);
    const r = await read([form, scan]);
    expect(r.unreadable).toHaveLength(1);
    expect(assess(r.submission).recommendation).toBeNull();
  });
});

describe("opening files", () => {
  const file = (id: string, name: string) => ({ name, bytes: new Uint8Array(readFileSync(join(import.meta.dirname, "../samples/files", id, name))) });
  it("tells text, scans and spreadsheets apart, and keeps table rows together", async () => {
    const [claims, scanned, sheet] = await readDocuments([file("orrin-cold-storage", "Claims history.pdf"), file("marlow-textiles", "Schedule scan.pdf"), file("harrow-coffee-houses", "Schedule of locations.xlsx")]);
    expect(claims.kind === "text" && claims.lines.find((l) => l.text.includes("Ammonia"))?.text).toBe("February 17, 2023 | Ammonia leak, clean-up | Closed | $61,500 | $0");
    expect(scanned.kind).toBe("scan");
    expect(sheet.kind === "sheet" && sheet.cells.size).toBe(144);
  });
  it("reports damaged and unsupported files instead of failing", async () => {
    const docs = await readDocuments([{ name: "a.pdf", bytes: new Uint8Array([1, 2, 3]) }, { name: "b.xlsx", bytes: new Uint8Array([1]) }, { name: "c.docx", bytes: new Uint8Array([1]) }]);
    expect(docs.map((d) => d.kind)).toEqual(["unreadable", "unreadable", "unreadable"]);
  });
});

describe("when two sources disagree", () => {
  const history = text("history", "Northfield Example Insurance", "May 1, 2024 | Burst pipe | $10,000", "June 1, 2025 | Burst pipe | $20,000");
  const rows = [{ date: "May 1, 2024", paid: "$10,000", cause: "Burst pipe", at: "history:2" }, { date: "June 1, 2025", paid: "$20,000", cause: "Burst tank", at: "history:3" }];
  const remarks = [{ about: "claims", building: null, raw: "No losses", meaning: "none", at: "form:5" }];
  const said = text("form", ...["Insured | Acme", "Start | March 1, 2027", "Revenue | $5,000,000", "x", "No losses"]);
  const readWith = async (issuer: object | null) => { ask.mockResolvedValue(answer({ remarks, claims: { historyAttached: true, issuer, rows } })); return read([said, history]); };
  it("says why the claims history is trusted, and points at both sources and every row", async () => {
    const r = await readWith({ raw: "Northfield Example Insurance", at: "history:1" });
    expect(r.discrepancies[0].why).toContain("issued by Northfield Example Insurance, the insurer that paid");
    expect(r.discrepancies[0].sources).toEqual([{ doc: "form", line: 5 }, { doc: "history", line: 2 }, { doc: "history", line: 3 }]);
  });
  it("never names an insurer the document doesn't", async () => {
    const { why } = (await readWith({ raw: "Made Up Mutual", at: "history:1" })).discrepancies[0];
    expect(why).not.toContain("Made Up");
    expect(why).toContain("lists each claim with its date and amount");
  });
  it("keeps a cause only when it is printed on that claim's line", async () => {
    const { claims } = (await readWith(null)).submission;
    expect((claims as { cause?: string }[]).map((c) => c.cause)).toEqual(["Burst pipe", undefined]);
  });
});

/* Each of these once came out as a value that was wrong but looked known, which
   the gap test can't catch. */
describe("print that is easy to misread", () => {
  const outcome = async (docs: ReadDoc[], body?: string, claims?: ReadDoc[]) => { const { submission: s } = await read(docs, body, claims); const a = assess(s); return a.recommendation?.action ?? a.gaps.filter((g) => g.result === "blocking").map((g) => g.id.split(".").at(-1)); };
  const withRow = (row: string, revenue = "$5,000,000") => text("form", "Insured | Acme", "Start | March 1, 2027", `Revenue | ${revenue}`, row);
  const line = "Main building | 1 Elm St, Dayton, OH | $4,000,000 | 1990 | 2015 | 20,000 | Yes";

  it.each([["$4.2MM", 4_200_000], ["$1.2B", 1_200_000_000], ["$1.2 billion", 1_200_000_000], ["$4.2 mil", 4_200_000], ["2 bldgs, $5,000,000", 5_000_000], ["50,000sf", 50_000], ["$4.2zz", null], ["$1M to $2M", null], ["-5000", null], ["(5,000)", null], ["1.200.000", null]])("amount %s", (raw, want) => expect(toNumber(raw)).toBe(want));
  it.each([["Before 2010", null], ["2009 to 2012", null], ["Replaced 2014", 2014]])("year %s", (raw, want) => expect(toYear(raw)).toBe(want));
  it.each([["31/12/2027", "2027-12-31"], ["02/30/2027", null], ["2027-13-45", null], ["February 30, 2027", null], ["March 2027", null], ["1st March 2027", "2027-03-01"]])("date %s", (raw, want) => expect(toDay(raw)).toBe(want));
  it.each(["N/A", "Not known", "Not sure", "No idea, will check", "No data", "Yes, partially"])("%s is neither yes nor no", (raw) => expect(toYes(raw)).toBeNull());
  it.each([["thousands of customers", 1], ["We sold thousands of units", 1], ["Values are in thousands of dollars", 1000], ["All values in thousands", 1000]])("unit in %s", (raw, want) => expect(unitOf(raw)).toBe(want));
  it.each([["Dayton, OH 45402", "OH"], ["Miami, Florida", "FL"], ["Tampa, fl 33601, USA", "FL"], ["Dayton OH 45402", "OH"], ["12 Florida Avenue", null]])("state in %s", (raw, want) => expect(stateIn(raw)).toBe(want));
  it("a part of a number is not that number", () => {
    expect([prints("Value | $19,600,000", "9,600,000"), prints("Revenue | $62 million", "$62"), prints("Revenue | $62 million", "$62 million"), prints("Paid $9,600,000.00", "$9,600,000"), prints("19 | 90", "1990"), prints("November", "No"), prints("x", "")]).toEqual([false, false, true, true, false, false, false]);
  });
  it("holds a file whose claims history is a scan or won't open", async () => {
    ask.mockImplementation(async ({ purpose }) => (purpose === "Read documents" ? answer({ buildings: [main], claims: { historyAttached: true, rows: [], proof: null } }) : { lines: ["Loss run", "May 1, 2024 | Fire | $2,000,000"], buildings: [] }));
    expect(await outcome([form], "Hello", [{ ...scan, id: "losses", name: "Attachment 3.pdf" } as ReadDoc])).toEqual(["claims"]);
    expect(await outcome([form], "Hello", [{ id: "claims-history", name: "Claims history.pdf", kind: "unreadable", reason: "Damaged" }])).toEqual(["claims"]);
    expect(await outcome([form], "No claims at all", [])).toEqual(["claims"]);
    expect((await read([form], "Hello", [{ ...history, name: "Claims history.pdf", pictures: [2] } as ReadDoc])).unreadable[0].name).toBe("Page 2 of Claims history.pdf");
  });
  it("reads units in a printed table, and the shorthand MM", async () => {
    const list = text("list", "Location | Address | TIV ($000) | Built | Roof", line.replace("$4,000,000", "12,500").replace("2015", "1985"));
    ask.mockResolvedValue(answer({ buildings: [{ ...main, value: "12,500", roofYear: "1985", at: "list:2" }] }));
    const r = await read([form, list]);
    expect(r.submission.buildings[0].value).toBe(12_500_000);
    expect(r.discrepancies).toMatchObject([{ about: "Units", sources: [{ doc: "list", line: 1 }] }]);
    expect(assess(r.submission).recommendation).toMatchObject({ action: "refer", route: "senior" });
    ask.mockResolvedValue(answer({ buildings: [{ ...main, value: "$4.2MM", roofYear: "1985" }] }));
    expect(await outcome([withRow(line.replace("$4,000,000", "$4.2MM").replace("2015", "1985"))])).toBe("refer");
  });
  it("doesn't take an original wiring date for a rewiring", async () => {
    for (const rewired of ["Original 1948", "1948"]) {
      ask.mockResolvedValue(answer({ buildings: [{ ...main, built: "1948", rewired }] }));
      expect(await outcome([withRow(`${line.replace("1990", "1948")} | ${rewired}`)])).not.toBe("quote");
    }
  });
  it("holds a file with no insured name", async () => {
    ask.mockResolvedValue(answer({ buildings: [main], insured: { raw: "", at: "form:1" } }));
    expect(await outcome([form])).toEqual(["insured"]);
  });
  it("gives buildings from two scans their own ids", async () => {
    ask.mockImplementation(async ({ purpose }) => (purpose === "Read documents" ? answer() : { lines: [], buildings: [{ ...main, name: purpose }] }));
    expect((await read([form, scan, { ...scan, id: "two", name: "Two.pdf" } as ReadDoc])).submission.buildings.map((b) => b.id)).toEqual(["s1", "s2"]);
  });
  it("holds a location only one of two readers saw", async () => {
    let n = 0;
    ask.mockImplementation(async ({ purpose }) => (purpose === "Read documents" ? answer() : { lines: [], buildings: n++ ? [main, { ...main, name: "Annex" }] : [main] }));
    const { submission } = await read([form, scan]);
    expect(submission.buildings).toHaveLength(2);
    expect(assess(submission).recommendation).toBeNull();
  });

  describe("in a spreadsheet", () => {
    const columns = { name: "A", address: null, state: "E", use: null, value: "B", built: "C", roofYear: "D", area: null, sprinklers: null, rewired: null };
    const { buildings: _none, ...rest } = answer({ schedule: { document: "schedule", headerLine: 1, columns, warehouseUses: [] } });
    void _none;
    const sheet = (...rows: [string, string, string, string, string][]) => ({ id: "schedule", name: "S.xlsx", kind: "sheet", columns: ["A", "B", "C", "D", "E"], lines: [], cells: new Map([["Site", "Value", "Built", "Roof", "State"], ...rows].map((r, i) => [i + 1, Object.fromEntries(r.flatMap((v, j) => (v ? [["ABCDE"[j], v]] : [])))])) }) as ReadDoc;
    beforeEach(() => { ask.mockResolvedValue(rest); });
    it.each(["Florida", "fl", "FL"])("%s is an excluded state", async (state) => expect(await outcome([form, sheet(["Shop", "3000000", "1990", "2015", state])])).toBe("refer"));
    it("a state nobody knows holds the file", async () => expect(await outcome([form, sheet(["Shop", "3000000", "1990", "2015", "Region 4"])])).toEqual(["state"]));
    it("an email that mentions thousands of customers changes no values", async () => expect((await read([form, sheet(["Shop", "3000000", "1990", "2015", "OH"])], "They serve thousands of customers")).submission.buildings[0].value).toBe(3_000_000));
    it("a shop called Total is a location, and the total is not", async () => {
      const { submission } = await read([form, sheet(["Shop", "3000000", "1990", "2015", "OH"], ["Total Wine store", "9000000", "1990", "1980", "OH"], ["Total", "12000000", "", "", ""])]);
      expect(submission.buildings.map((b) => b.name)).toEqual(["Shop", "Total Wine store"]);
      expect(assess(submission).recommendation?.action).toBe("refer");
    });
  });
});

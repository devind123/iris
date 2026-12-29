import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { assess } from "@/engine/assess";
import { SAMPLES, truthOf } from "../samples/definitions";

const FILES = join(import.meta.dirname, "../samples/files");

describe.each(SAMPLES)("sample $number, $insured", (s) => {
  it("gives the expected result when read perfectly", () => {
    const a = assess(truthOf(s, "2026-12-29"));
    expect(a.gaps.filter((g) => g.result === "blocking").map((g) => g.id)).toEqual(s.expect.blocking);
    if (s.expect.blocking.length) expect(a.recommendation).toBeNull();
    else expect(a.recommendation).toMatchObject({ action: s.expect.outcome, route: s.expect.route });
  });

  it("has every attachment on disk, and a spreadsheet that adds up", async () => {
    const mail = JSON.parse(readFileSync(join(FILES, s.id, "email.json"), "utf8"));
    for (const name of mail.attachments) expect(existsSync(join(FILES, s.id, name)), name).toBe(true);
    if (s.scannedSchedule) return;
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(join(FILES, s.id, "Schedule of locations.xlsx"));
    const values: unknown[] = [];
    book.worksheets[0].eachRow((row) => row.eachCell((cell) => values.push(cell.result ?? cell.value)));
    expect(values).toContain(s.rows.reduce((n, r) => n + r.value, 0));
    for (const r of s.rows) expect(values).toContain(r.value);
  });
});

it("quotes sample 9 once the property record is confirmed", () => {
  const s = SAMPLES[8];
  const truth = truthOf(s, "2026-12-29");
  expect(assess({ ...truth, buildings: [{ ...truth.buildings[0], built: 1988 }] }).recommendation?.action).toBe("quote");
});

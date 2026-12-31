import { describe, expect, it } from "vitest";
import { assess } from "@/engine/assess";
import type { Building, Submission } from "@/engine/submission";
import { limitsBehind } from "@/lib/limits";

const b = (over: Partial<Building> = {}): Building => ({ id: "b1", name: "Plant", state: "OH", value: 5_000_000, built: 1990, roofYear: 2015, area: 20_000, warehouse: false, sprinklers: true, rewired: true, ...over });
const file = (buildings: Building[], over: Partial<Submission> = {}): Submission => ({ received: "2026-12-29", startDate: "2027-03-01", insured: "Test Co", industry: "accepted", revenue: 5_000_000, payroll: 1, claims: [], buildings, ...over });
const claims = (n: number, paid: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, date: "2024-01-01", paid }));
const statuses = (s: Submission) => Object.fromEntries(assess(s).checks.map((c) => [c.rule, c.status]));

describe("the exact limit", () => {
  it("says which claims limit failed and which passed", () => {
    const a = assess(file([b()], { claims: [...claims(5, 60_000), { id: "old", date: "2015-01-01", paid: 9_000_000 }] }));
    expect(a.recommendation!.reason).toBe("Over a claims limit, which means decline. Failed: 5 claims in 5 years, limit 4. Related limits passed: $300,000 paid in 5 years, limit $1,000,000.");
  });
  it("the other way round, and both", () => {
    expect(assess(file([b()], { claims: claims(1, 1_000_001) })).recommendation!.reason).toContain("Failed: $1,000,001 paid in 5 years, limit $1,000,000. Related limits passed: 1 claim in 5 years, limit 4.");
    expect(assess(file([b()], { claims: claims(5, 300_000) })).recommendation!.reason).toMatch(/^Over both claims limits/);
  });
  it("compares a property rule with the other property rules, not with claims", () => {
    const { failed, passed } = limitsBehind(assess(file([b({ roofYear: 1999 }), b({ id: "b2", name: "Annex" })])).checks);
    expect(failed.map((l) => l.says)).toEqual(["oldest roof 28 years (Plant)"]);
    expect(passed.map((l) => l.says)).toEqual(["0 of 2 locations in FL or LA"]);
  });
  it("says 'at least' when an amount wasn't read, and never claims the other limit passed", () => {
    const c = claims(5, 10); 
    const { failed, passed } = limitsBehind(assess(file([b()], { claims: [{ ...c[0], paid: { unknown: "uncertain" } }, ...c.slice(1)] })).checks);
    expect([failed.map((l) => l.actual), passed]).toEqual([["5"], []]);
  });
  it("agrees with the rules at every limit", () => {
    for (const s of [file([b({ roofYear: 2007 })]), file([b({ roofYear: 2006 })]), file([b()], { claims: claims(4, 250_000) }), file([b()], { claims: claims(4, 250_001) }), file([b()], { revenue: 50_000_001 }), file([b({ warehouse: true, area: 60_000, sprinklers: false })]), file([b({ built: 1950, rewired: false })]), file([b({ state: "FL" })]), file([b()], { industry: "sawmills" })])
      for (const c of assess(s).checks) if (c.status === "fired" || c.status === "clear") { expect(c.limits.length, c.rule).toBeGreaterThan(0); expect(c.limits.some((l) => !l.ok), c.rule).toBe(c.status === "fired"); }
  });
});

describe("rules that don't apply", () => {
  it("sprinklers and rewiring need a large warehouse and an old building", () => {
    expect(statuses(file([b()]))).toMatchObject({ sprinklers: "na", rewiring: "na", roof: "clear" });
    expect(statuses(file([b({ warehouse: true, area: 60_000, built: 1950 })]))).toMatchObject({ sprinklers: "clear", rewiring: "clear" });
    expect(statuses(file([b({ value: 100_000 })]))).toMatchObject({ roof: "na", state: "clear" });
  });
  it("an unknown never passes for 'doesn't apply'", () => {
    expect(statuses(file([b({ built: { unknown: "missing" }, rewired: { unknown: "missing" } })])).rewiring).toBe("open");
    expect(statuses(file([b({ warehouse: true, area: { unknown: "missing" }, sprinklers: false })])).sprinklers).toBe("open");
  });
});

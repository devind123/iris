import { describe, expect, it } from "vitest";
import { assess } from "@/engine/assess";
import { MISSING, type Building, type Claim, type Submission } from "@/engine/submission";

const building = (over: Partial<Building> = {}): Building => ({
  id: "a", name: "Main building", state: "OH", value: 5_000_000, built: 1990, roofYear: 2015, area: 20_000, warehouse: false, sprinklers: true, rewired: true, ...over,
});
const file = (over: Partial<Submission> = {}, ...buildings: Partial<Building>[]): Submission => ({
  received: "2026-12-29", startDate: "2027-03-01", insured: "Test Co", industry: "accepted", revenue: 5_000_000, payroll: 1_000_000, claims: [],
  buildings: (buildings.length ? buildings : [{}]).map((b, i) => building({ id: `b${i}`, ...b })), ...over,
});
const claimsOf = (...paid: number[]): Claim[] => paid.map((p, i) => ({ id: `c${i}`, date: "2024-06-01", paid: p }));
const action = (s: Submission) => assess(s).recommendation?.action ?? null;
const result = (s: Submission) => Object.fromEntries(assess(s).gaps.map((g) => [g.id, g.result]));

describe("rules, on both sides of every limit", () => {
  it.each([
    ["clean file", file(), "quote"],
    ["roof exactly 20 years old", file({}, { roofYear: 2007 }), "quote"],
    ["roof 21 years old", file({}, { roofYear: 2006 }), "refer"],
    ["warehouse of 50,000 sq ft, no sprinklers", file({}, { warehouse: true, area: 50_000, sprinklers: false }), "quote"],
    ["warehouse of 50,001 sq ft, no sprinklers", file({}, { warehouse: true, area: 50_001, sprinklers: false }), "refer"],
    ["large warehouse with sprinklers", file({}, { warehouse: true, area: 90_000 }), "quote"],
    ["large factory without sprinklers", file({}, { area: 90_000, sprinklers: false }), "quote"],
    ["built 1960, not rewired", file({}, { built: 1960, rewired: false }), "quote"],
    ["built 1959, not rewired", file({}, { built: 1959, rewired: false }), "refer"],
    ["built 1959, rewired", file({}, { built: 1959 }), "quote"],
    ["old roof on a $249,999 building", file({}, {}, { value: 249_999, roofYear: 1980 }), "quote"],
    ["old roof on a $250,000 building", file({}, {}, { value: 250_000, roofYear: 1980 }), "refer"],
    ["$40k shed in Florida", file({}, {}, { value: 40_000, state: "FL" }), "refer"],
    ["Louisiana", file({}, { state: "LA" }), "refer"],
    ["nightclub", file({ industry: "nightclubs" }), "refer"],
    ["revenue at the limit", file({ revenue: 50_000_000 }), "quote"],
    ["revenue over the limit", file({ revenue: 50_000_001 }), "refer"],
    ["4 claims", file({ claims: claimsOf(1, 1, 1, 1) }), "quote"],
    ["5 claims", file({ claims: claimsOf(1, 1, 1, 1, 1) }), "decline"],
    ["exactly $1M paid", file({ claims: claimsOf(1_000_000) }), "quote"],
    ["over $1M paid", file({ claims: claimsOf(600_000, 400_001) }), "decline"],
    ["5 claims in Florida", file({ claims: claimsOf(1, 1, 1, 1, 1) }, { state: "FL" }), "refer"],
  ])("%s", (_, s, expected) => expect(action(s)).toBe(expected));

  it("counts claims from exactly 5 years before the start date", () => {
    const at = (date: string) => file({ claims: Array.from({ length: 5 }, (_, i) => ({ id: `${i}`, date, paid: 1 })) });
    expect(action(at("2022-03-01"))).toBe("decline");
    expect(action(at("2022-02-28"))).toBe("quote");
  });
  it("routes by the total, not by one building", () => {
    expect(assess(file({}, {}, { value: 5_000_001 })).recommendation?.route).toBe("senior");
  });
});

describe("gap test", () => {
  it("ignores a missing build year on a small shed", () => {
    const a = assess(file({}, {}, { name: "Storage shed", value: 40_000, built: MISSING }));
    expect(a.recommendation?.action).toBe("quote");
    expect(a.gaps).toMatchObject([{ result: "non_blocking", sweep: { segments: [{ from: 1900, to: 2026, outcome: "quote" }] } }]);
    expect(a.gaps[0].finding).toContain("under $250k");
  });
  it("blocks on a missing roof year, and never guesses", () => {
    const a = assess(file({}, { built: 1979, roofYear: MISSING }));
    expect(a.recommendation).toBeNull();
    expect(a.gaps[0]).toMatchObject({ result: "blocking", sweep: { segments: [{ from: 1979, to: 2006, outcome: "refer" }, { from: 2007, to: 2026, outcome: "quote" }] } });
  });
  it("knows a roof can't be older than its building", () => {
    expect(result(file({}, { built: 2010, roofYear: MISSING }))).toEqual({ "buildings.b0.roofYear": "non_blocking" });
  });
  it("accepts a narrower range only with evidence", () => {
    const roof = (evidence?: string) => file({}, { built: 1979, roofYear: { unknown: "uncertain", range: { min: 2019 }, evidence } });
    expect(action(roof("Broker reply: redone after the 2019 storm"))).toBe("quote");
    expect(action(roof())).toBeNull();
  });
  it("blocks when documents disagree on sprinklers in a large warehouse", () => {
    const s = (area: number) => file({}, { warehouse: true, area, sprinklers: { unknown: "conflict" } });
    expect(result(s(80_000))).toEqual({ "buildings.b0.sprinklers": "blocking" });
    expect(result(s(40_000))).toEqual({});
  });
  it("blocks when two readings of a value lead to different people", () => {
    const s = (...readings: number[]) => file({}, { value: { unknown: "uncertain", readings, evidence: "Scan, page 1" } });
    expect(assess(s(9_600_000, 19_600_000)).gaps[0]).toMatchObject({ result: "blocking", sweep: { options: [{ route: "underwriter" }, { route: "senior" }] } });
    expect(assess(s(6_100_000, 6_700_000)).recommendation?.action).toBe("quote");
  });
  it("always blocks on a missing mandatory item, even when the outcome is already certain", () => {
    expect(result(file({ claims: MISSING }, { state: "FL" }))).toEqual({ claims: "blocking" });
    expect(result(file({}, { value: MISSING }))).toEqual({ "buildings.b0.value": "blocking" });
    expect(result(file({ insured: MISSING }))).toEqual({ insured: "blocking" });
    expect(assess({ ...file(), buildings: [] })).toMatchObject({ recommendation: null, gaps: [{ id: "buildings", result: "blocking" }] });
  });
  it("stops caring about a roof once Florida already means refer", () => {
    expect(result(file({}, { state: "FL", built: 1979, roofYear: MISSING }))).toEqual({ "buildings.b0.roofYear": "non_blocking" });
  });
  it("catches gaps that only matter together", () => {
    // Neither unknown amount is over $1M alone with the other at zero, but both can be.
    const half = { unknown: "uncertain" as const, readings: [100_000, 600_000], evidence: "Scan" };
    const s = file({ claims: [{ id: "x", date: "2024-01-01", paid: half }, { id: "y", date: "2024-01-01", paid: half }] });
    expect(result(s)).toEqual({ "claims.x.paid": "blocking", "claims.y.paid": "blocking" });
    // Rewiring matters only if the building turns out to be old.
    expect(result(file({}, { built: MISSING, rewired: MISSING }))).toEqual({ "buildings.b0.built": "blocking", "buildings.b0.rewired": "blocking" });
  });
  it("checks whether a missing start date can change the outcome", () => {
    expect(result(file({ startDate: MISSING }))).toEqual({ startDate: "non_blocking" });
    expect(result(file({ startDate: MISSING }, { roofYear: 2006 }))).toEqual({ startDate: "blocking" });
  });
  it("treats gaps as blocking when there are too many combinations", () => {
    const many = Array.from({ length: 20 }, () => ({ built: 1950, roofYear: MISSING, value: 300_000 }));
    const a = assess(file({}, ...many));
    expect(a.capped).toBe(true);
    expect(a.gaps.every((g) => g.result === "blocking")).toBe(true);
  });
  it("still handles 140 locations with harmless gaps", () => {
    const many = Array.from({ length: 140 }, (_, i) => (i % 3 ? { value: 230_000 } : { value: 40_000, built: MISSING, roofYear: MISSING }));
    const a = assess(file({}, ...many));
    expect(a.capped).toBe(false);
    expect(a.recommendation).toMatchObject({ action: "quote", route: "senior" });
  });
});

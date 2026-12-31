import { describe, expect, it } from "vitest";
import { gapLine, reasonFor, shortReason, valueLabel } from "@/lib/reasons";
import type { Case } from "@/lib/types";
import { hoursOpen, rowFor, summarise } from "@/lib/work";
import { recordedRuns } from "@/server/samples";

const cases: Case[] = recordedRuns().map((r) => ({ id: r.id, status: r.status, route: r.route, data: structuredClone(r.data), decision: null, receivedAt: new Date("2026-12-29T15:00:00Z") }));
const get = (id: string) => cases.find((c) => c.id === id)!;

describe("the reason under each status", () => {
  it("shows the range the gap test really tried", () => {
    const gap = get("kessler-machine-shop").data.assessment!.gaps[0];
    if (gap.sweep?.kind !== "scale") throw new Error("expected years");
    const { from, to } = gap.sweep.segments[0];
    expect(reasonFor(get("kessler-machine-shop"))).toBe(`Storage shed build year missing. Tested ${from}-${to}: still quote.`);
    // It follows the data, so a different test gives a different line.
    gap.sweep.segments = [{ ...gap.sweep.segments[0], to: 1959, outcome: "refer" }, { ...gap.sweep.segments[0], from: 1960 }];
    expect(gapLine(gap)).toBe(`Storage shed build year missing. Tested ${from}-${to}: refer up to 1959, quote from 1960.`);
  });
  it("names the rule and the fact", () => {
    expect(reasonFor(get("orrin-cold-storage"))).toBe("5 claims in 5 years, limit 4. Passed: $315,700 paid in 5 years, limit $1,000,000.");
    expect(reasonFor(get("lakefront-self-storage"))).toBe("2 of 2 locations in FL or LA (Building A, Building B), none allowed. Passed: oldest roof 14 years (Building B), limit 20 years.");
    expect(reasonFor(get("delmar-print-works"))).toMatch(/^Meets all \d rules that apply/);
  });
  it("says what each answer would mean when a gap holds the file", () => {
    expect(reasonFor(get("ridgeway-foods"))).toBe("Distribution warehouse sprinklers: documents disagree. No: refer. Yes: quote.");
    expect(reasonFor(get("marlow-textiles"))).toBe("Weaving mill insured value unclear. $9.6M: quote by the underwriter. $19.6M: quote by the senior underwriter.");
  });
});

describe("the few words in a table row", () => {
  it.each([
    ["orrin-cold-storage", "5 claims in 5 years, limit 4"],
    ["lakefront-self-storage", "2 of 2 locations in FL or LA"],
    ["kessler-machine-shop", "Build year missing, no effect"],
    ["delmar-print-works", "Meets every rule"],
    ["ridgeway-foods", "Documents disagree on sprinklers"],
    ["marlow-textiles", "Insured value unclear"],
    ["benning-hotels", "Build year missing, +1 more"],
  ])("%s: %s", (id, words) => expect(shortReason(get(id).data)).toBe(words));
  it("stays short for every sample", () => { for (const c of cases) expect(shortReason(c.data).length).toBeLessThan(36); });
  it("keeps Iris's recommendation apart from what the person decided", () => {
    const over: Case = { ...get("orrin-cold-storage"), status: "decided", decision: { action: "quote", reason: "Fine", by: "Theo Marsh", role: "underwriter", at: "2026-12-29T16:30:00Z" } };
    expect(rowFor(over, "underwriter")).toMatchObject({ label: "Decline", holder: "Theo Marsh", title: "Decided to quote" });
  });
});

it("shows every total an unresolved value allows", () => {
  expect(valueLabel(get("marlow-textiles").data)).toBe("$9.6M or $19.6M");
  expect(valueLabel(get("harrow-coffee-houses").data)).toBe("$32M");
  const data = structuredClone(get("tolland-furniture").data);
  data.submission!.buildings[0].value = { unknown: "missing" };
  expect(valueLabel(data)).toBe("$1.3M plus an unknown value");
  data.submission!.buildings = [];
  data.tiv = 0;
  expect(valueLabel(data)).toBe("Not known"); // nothing was read, which is not a value of $0
});

it("works out the numbers at the top from the cases", () => {
  const now = new Date("2026-12-29T18:00:00Z");
  expect(summarise(cases, now)).toMatchObject({ decided: 0, medianDecision: null, oldestHours: 3 });
  expect(summarise(cases, now).avoided.map((c) => c.id)).toEqual(["kessler-machine-shop"]);
  const done: Case = { ...get("delmar-print-works"), status: "decided", decision: { action: "quote", reason: "Fine", by: "Theo Marsh", role: "underwriter", at: "2026-12-29T16:30:00Z" } };
  expect(hoursOpen(done, now)).toBe(1.5); // the clock stops at the decision
  expect(summarise([done], now)).toMatchObject({ decided: 1, medianDecision: 1.5, oldest: null });
});

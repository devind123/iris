import { expect, it } from "vitest";
import { assess } from "@/engine/assess";
import { isUnknown, MISSING, type Building, type Submission } from "@/engine/submission";

/* The worst mistake is calling a gap harmless when it isn't. This checks the
   gap test against a slow, separate version of the rules that tries every
   single year and shares no code with the engine. */

type Plain = {
  start: number; industry: string; revenue: number; claims: number;
  b: { state: string; value: number; built: number; roof: number; area: number; wh: boolean; spr: boolean; rew: boolean }[];
};
function slow(p: Plain) {
  const exception = p.industry !== "accepted" || p.revenue > 50e6
    || p.b.some((x) => x.state === "FL" || x.state === "LA")
    || p.b.filter((x) => x.value >= 250e3).some((x) => p.start - x.roof > 20 || (x.wh && x.area > 50e3 && !x.spr) || (x.built < 1960 && !x.rew));
  const total = p.b.reduce((n, x) => n + x.value, 0);
  return `${exception ? "refer" : p.claims >= 5 ? "decline" : "quote"}/${total <= 10e6 ? "u" : total <= 50e6 ? "s" : "c"}`;
}

let seed = 20261229;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const one = <T,>(...items: T[]) => items[Math.floor(random() * items.length)];
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

it("agrees with brute force on 10,000 random files", () => {
  const seen = { blocking: 0, harmless: 0 };
  for (let n = 0; n < 10_000; n++) {
    let left = one(1, 1, 2, 2); // unknowns to hand out
    const maybe = <V,>(v: V) => (left > 0 && random() < 0.22 ? (left--, MISSING) : v);
    const buildings = range(1, one(1, 2, 3)).map((i): Building => {
      const built = one(1940, 1958, 1959, 1960, 1985, 2005, 2008, 2015);
      return {
        id: `b${i}`, name: `B${i}`, state: one("OH", "OH", "OH", "OH", "OH", "FL"), value: one(40_000, 249_999, 250_000, 4_000_000, 9_900_000, 41_000_000),
        built: maybe(built), roofYear: maybe(Math.max(built, one(2004, 2006, 2007, 2012, 2020))),
        area: maybe(one(8_000, 50_000, 50_001, 80_000)), warehouse: maybe(random() < 0.5), sprinklers: maybe(random() < 0.6), rewired: maybe(random() < 0.7),
      };
    });
    const count = one(0, 0, 1, 4, 5);
    const s: Submission = {
      received: "2026-12-29", startDate: "2027-03-01", insured: "X", payroll: 1, buildings,
      industry: maybe(one("accepted", "accepted", "accepted", "accepted", "sawmills")), revenue: maybe(one(1e6, 1e6, 50e6, 50e6 + 1)),
      claims: range(1, count).map((i) => ({ id: `c${i}`, date: "2025-01-01", paid: 100 })),
    };

    // Every unknown, with every value it could really take.
    const fields: { id: string; values: unknown[]; set: (p: Plain, v: never) => void }[] = [];
    if (isUnknown(s.industry)) fields.push({ id: "industry", values: ["accepted", "explosives", "nightclubs"], set: (p, v) => (p.industry = v) });
    if (isUnknown(s.revenue)) fields.push({ id: "revenue", values: [0, 1e6, 50e6, 50e6 + 1, 9e8], set: (p, v) => (p.revenue = v) });
    buildings.forEach((b, i) => {
      const id = (k: string) => `buildings.${b.id}.${k}`;
      if (isUnknown(b.built)) fields.push({ id: id("built"), values: range(1900, 2026), set: (p, v) => (p.b[i].built = v) });
      if (isUnknown(b.roofYear)) fields.push({ id: id("roofYear"), values: range(isUnknown(b.built) ? 1900 : b.built, 2026), set: (p, v) => (p.b[i].roof = v) });
      if (isUnknown(b.area)) fields.push({ id: id("area"), values: [0, 100, 49_999, 50_000, 50_001, 1e6], set: (p, v) => (p.b[i].area = v) });
      if (isUnknown(b.warehouse)) fields.push({ id: id("warehouse"), values: [true, false], set: (p, v) => (p.b[i].wh = v) });
      if (isUnknown(b.sprinklers)) fields.push({ id: id("sprinklers"), values: [true, false], set: (p, v) => (p.b[i].spr = v) });
      if (isUnknown(b.rewired)) fields.push({ id: id("rewired"), values: [true, false], set: (p, v) => (p.b[i].rew = v) });
    });
    const plain = { start: 2027, industry: s.industry, revenue: s.revenue, claims: count,
      b: buildings.map((b) => ({ state: b.state, value: b.value, built: b.built, roof: b.roofYear, area: b.area, wh: b.warehouse, spr: b.sprinklers, rew: b.rewired })) } as Plain;

    const matters = new Set<string>();
    const all = new Set<string>();
    const walk = (rest: typeof fields, moving: string) => {
      if (!rest.length) {
        const f = fields.find((x) => x.id === moving);
        const seenHere = new Set((f?.values ?? [null]).map((v) => { f?.set(plain, v as never); return slow(plain); }));
        seenHere.forEach((x) => all.add(x));
        if (seenHere.size > 1) matters.add(moving);
        return;
      }
      for (const v of rest[0].values) { rest[0].set(plain, v as never); walk(rest.slice(1), moving); }
    };
    if (fields.length) for (const f of fields) walk(fields.filter((x) => x !== f), f.id);
    else walk([], "");

    const a = assess(s);
    const blocking = new Set(a.gaps.filter((g) => g.result === "blocking").map((g) => g.id));
    expect([...blocking].sort(), JSON.stringify(s)).toEqual([...matters].sort());
    if (matters.size) { seen.blocking++; expect(a.recommendation).toBeNull(); }
    else {
      if (fields.length) seen.harmless++;
      const r = a.recommendation!;
      expect([...all], JSON.stringify(s)).toEqual([`${r.action}/${r.route[0]}`]);
    }
  }
  // Make sure the random files really exercised both sides.
  expect(seen.blocking).toBeGreaterThan(800);
  expect(seen.harmless).toBeGreaterThan(800);
});

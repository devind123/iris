import type { Building, Claim, Submission } from "@/engine/submission";
import { isUnknown, MISSING } from "@/engine/submission";
import { CURRENT_RULES } from "@/engine/rules";
import { toDay, toNumber, toRewired, toState, toYear, toYes } from "./parse";

const PARSE: Record<string, (raw: string) => unknown> = {
  value: toNumber, area: toNumber, revenue: toNumber, payroll: toNumber, paid: toNumber,
  built: toYear, roofYear: toYear, startDate: toDay, date: toDay, sprinklers: toYes, warehouse: toYes,
  state: toState, insured: (raw) => raw.trim() || null,
  industry: (raw) => (raw === "accepted" || CURRENT_RULES.excludedIndustries.includes(raw) ? raw : null),
};

/** Puts a value a person has settled into the submission. Returns null if it doesn't make sense. */
export function settleFact(s: Submission, gap: string, raw: string): Submission | null {
  const key = gap.split(".").at(-1)!;
  const building = s.buildings.find((b) => gap.startsWith(`buildings.${b.id}.`));
  const value = key === "rewired" ? toRewired(raw, building?.built ?? MISSING) : Object.hasOwn(PARSE, key) ? PARSE[key](raw) : null;
  if (value === null) return null;
  if (typeof value === "number" && (key === "built" || key === "roofYear") && value > Number(s.received.slice(0, 4))) return null;
  return put(s, gap, value);
}

/** Narrows a year to what someone actually said, such as "after the 2019 storm". */
export function narrowYear(s: Submission, gap: string, range: { min: number | null; max: number | null }, said: string): Submission | null {
  if (!/\.(built|roofYear)$/.test(gap) || (range.min === null && range.max === null)) return null;
  return put(s, gap, { unknown: "uncertain", range: { min: range.min ?? undefined, max: range.max ?? undefined }, evidence: `the broker's reply, "${said}"` });
}

function put(s: Submission, gap: string, value: unknown): Submission | null {
  const parts = gap.split(".");
  const key = parts.at(-1)!;
  if (parts.length === 1) return Object.hasOwn(s, key) ? { ...s, [key]: value } : null;
  const [group, id] = parts;
  if (group === "buildings" && s.buildings.some((b) => b.id === id && Object.hasOwn(b, key))) {
    return { ...s, buildings: s.buildings.map((b): Building => (b.id === id ? { ...b, [key]: value } : b)) };
  }
  if (group === "claims" && !isUnknown(s.claims) && s.claims.some((c) => c.id === id && Object.hasOwn(c, key))) {
    return { ...s, claims: s.claims.map((c): Claim => (c.id === id ? { ...c, [key]: value } : c)) };
  }
  return null;
}

import { CURRENT_RULES } from "@/engine/rules";
import { isUnknown } from "@/engine/submission";
import { LIMITS } from "./authority";
import { money } from "./format";
import type { CaseData, Decider, Fact } from "./types";

export type Meter = { value: number; limit: number; label: string; over: boolean };

/** How close a fact is to the rule that applies to it. Null when no limit applies. */
export function meterFor(fact: Fact, d: CaseData, route: Decider): Meter | null {
  const s = d.submission;
  if (!s) return null;
  const meter = (value: number, limit: number, label: string): Meter => ({ value, limit, label, over: value > limit });
  if (fact.id === "roof") {
    const year = Number((isUnknown(s.startDate) ? s.received : s.startDate).slice(0, 4));
    const age = year - Number(fact.value.slice(0, 4));
    return Number.isFinite(age) ? meter(age, CURRENT_RULES.maxRoofAge, `${age} of ${CURRENT_RULES.maxRoofAge} years`) : null;
  }
  if (fact.id === "claims" && !isUnknown(s.claims)) {
    const most = CURRENT_RULES.claims.declineCount - 1;
    return meter(s.claims.length, most, `Up to ${most} allowed`);
  }
  if (fact.id === "revenue" && !isUnknown(s.revenue)) return meter(s.revenue, CURRENT_RULES.maxRevenue, `Limit ${money(CURRENT_RULES.maxRevenue)}`);
  if (fact.id === "largest" && d.locations === 1 && Number.isFinite(LIMITS[route])) return meter(d.tiv, LIMITS[route], `Limit ${money(LIMITS[route])} for this person`);
  return null;
}

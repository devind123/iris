import { routeFor } from "@/lib/authority";
import type { Action, Decider } from "@/lib/types";
import type { Rules } from "./rules";
import type { KnownBuilding, KnownClaim } from "./submission";

/** Every rule that can fire, as bits, so many combinations can be compared quickly. */
export const FIRED = { state: 1, roof: 2, sprinklers: 4, rewiring: 8, industry: 16, revenue: 32, claims: 64 } as const;
export type RuleId = keyof typeof FIRED;

export type Outcome = { action: Action; route: Decider };

/** The date ages are measured from, moved back by whole years. */
export const yearsBefore = (iso: string, years: number) => `${Number(iso.slice(0, 4)) - years}${iso.slice(4)}`;

export function evaluateBuilding(b: KnownBuilding, asOf: string, rules: Rules): number {
  let fired = 0;
  // A state is not a building rule, so it counts whatever the building is worth.
  if (rules.excludedStates.includes(b.state)) fired |= FIRED.state;
  if (b.value < rules.ignoreBuildingsUnder) return fired;
  if (Number(asOf.slice(0, 4)) - b.roofYear > rules.maxRoofAge) fired |= FIRED.roof;
  if (b.warehouse && b.area > rules.warehouseArea && !b.sprinklers) fired |= FIRED.sprinklers;
  if (b.built < rules.rewiringBefore && !b.rewired) fired |= FIRED.rewiring;
  return fired;
}

export function claimsDecline(claims: KnownClaim[], asOf: string, rules: Rules): boolean {
  const since = yearsBefore(asOf, rules.claims.years);
  let count = 0;
  let paid = 0;
  for (const c of claims) {
    if (c.date < since) continue;
    count += 1;
    paid += c.paid;
  }
  return count >= rules.claims.declineCount || paid > rules.claims.declinePaidOver;
}

/** An appetite exception is always referred, even when the claims alone would mean decline. */
export function outcomeOf(exception: boolean, decline: boolean, total: number): Outcome {
  return { action: exception ? "refer" : decline ? "decline" : "quote", route: routeFor(total) };
}

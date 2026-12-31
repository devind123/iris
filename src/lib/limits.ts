import type { Check } from "@/engine/assess";
import type { RuleId } from "@/engine/evaluate";

/** One measured limit: what the file has, what the guide allows, and whether it passes. */
export type Limit = { name: string; actual: string; limit: string; ok: boolean; /** The fact in a few words, such as "5 claims in 5 years". */ says: string };

/** Limits that belong together, so a failed one can be read beside its neighbours. */
const GROUP: Record<RuleId, string> = { industry: "business", revenue: "business", state: "property", roof: "property", sprinklers: "property", rewiring: "property", claims: "claims" };

/** The limits that failed, and the related ones that passed. */
export function limitsBehind(checks: Check[]): { failed: Limit[]; passed: Limit[] } {
  const groups = new Set(checks.filter((c) => c.status === "fired").map((c) => GROUP[c.rule]));
  const near = checks.filter((c) => groups.has(GROUP[c.rule])).flatMap((c) => c.limits);
  return { failed: near.filter((l) => !l.ok), passed: near.filter((l) => l.ok) };
}

export const sayLimits = (limits: Limit[]) => limits.map((l) => `${l.says}, ${l.limit === "none" ? "none allowed" : `limit ${l.limit}`}`).join("; ");

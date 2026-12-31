import type { Decider, Role } from "./types";

/** Limits given by the client, by total insured value. */
export const LIMITS: Record<Decider, number> = {
  underwriter: 10_000_000,
  senior: 50_000_000,
  cuo: Infinity,
};

export const isDecider = (role: Role): role is Decider => role in LIMITS;

const RANK: Decider[] = ["underwriter", "senior", "cuo"];
/** The more senior of two people. */
export const higher = (a: Decider, b: Decider) => (RANK.indexOf(a) >= RANK.indexOf(b) ? a : b);

/** The lowest role with enough authority for this value. */
export function routeFor(tiv: number): Decider {
  if (tiv <= LIMITS.underwriter) return "underwriter";
  if (tiv <= LIMITS.senior) return "senior";
  return "cuo";
}

/** Who receives a file when this role refers it. The CUO has nobody above them. */
export function referTo(role: Decider, tiv: number): Decider | null {
  if (role === "cuo") return null;
  if (role === "senior") return "cuo";
  return tiv <= LIMITS.senior ? "senior" : "cuo";
}

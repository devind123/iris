/* The appetite guide, as data. Tarnfield gave us the authority limits and the
   rule that any appetite exception is referred. Everything else was written
   for this demo. Change a rule by adding a new version, never by editing one
   that has been used: past decisions point back at the version they used. */

export type Rules = {
  version: string;
  excludedIndustries: string[];
  excludedStates: string[];
  maxRoofAge: number;
  /** Warehouses larger than this need sprinklers. */
  warehouseArea: number;
  /** Buildings older than this need rewiring. */
  rewiringBefore: number;
  /** Building rules skip buildings insured for less than this. */
  ignoreBuildingsUnder: number;
  /** General liability: revenue above this is referred. */
  maxRevenue: number;
  claims: { years: number; declineCount: number; declinePaidOver: number };
  /** Fields the policy record needs in the end, even when they can't change the decision. */
  neededLater: string[];
};

export const RULES_V1: Rules = {
  version: "1",
  excludedIndustries: ["explosives", "bulk chemicals", "sawmills", "nightclubs"],
  excludedStates: ["FL", "LA"],
  maxRoofAge: 20,
  warehouseArea: 50_000,
  rewiringBefore: 1960,
  ignoreBuildingsUnder: 250_000,
  maxRevenue: 50_000_000,
  claims: { years: 5, declineCount: 5, declinePaidOver: 1_000_000 },
  neededLater: ["built", "roofYear", "startDate", "revenue", "payroll"],
};

export const CURRENT_RULES = RULES_V1;

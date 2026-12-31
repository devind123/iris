import type { Role } from "./types";

/** Invented people, one per role, so reviewers can switch without signing up. */
export const PEOPLE: Record<Role, { name: string; initials: string; title: string }> = {
  assistant: { name: "Rosa Lind", initials: "RL", title: "Underwriting assistant" },
  underwriter: { name: "Theo Marsh", initials: "TM", title: "Underwriter" },
  senior: { name: "Imani Cole", initials: "IC", title: "Senior underwriter" },
  cuo: { name: "Grant Avery", initials: "GA", title: "Chief Underwriting Officer" },
  compliance: { name: "Lena Ortiz", initials: "LO", title: "Compliance lead" },
};

export const ROLES = Object.keys(PEOPLE) as Role[];
export const isRole = (value: unknown): value is Role => typeof value === "string" && Object.hasOwn(PEOPLE, value);

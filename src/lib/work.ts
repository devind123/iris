import type { Case, Role } from "./types";

/** Whether this file has something for this role to do right now. */
export function needsRole(file: Case, role: Role) {
  if (role === "assistant") return file.data.draft !== null;
  return file.status === "ready" && file.route === role;
}

/** Why a file is where it is, in words a person can act on. */
export function reasonFor(file: Case, role: Role): { why: string; next: string } {
  const { gaps } = file.data.assessment;
  const holds = gaps.find((g) => g.result === "blocking");
  const gap = holds ?? gaps.find((g) => g.result === "non_blocking");
  const missing = gap ? `${gap.field}${gap.subject ? ` of the ${gap.subject.split(",")[0].toLowerCase()}` : ""}` : "";
  if (file.status === "decided") return { why: `Decided by ${file.decision?.by}`, next: "View the record" };
  if (role === "assistant" && file.data.draft) {
    return holds
      ? { why: `${missing} decides the outcome`, next: "Approve the broker request" }
      : { why: `${missing} is missing, but nothing is on hold`, next: "Approve the broker request" };
  }
  if (file.status === "blocked") return { why: `${missing} decides the outcome`, next: "Assistant approves the broker request" };
  if (file.status === "waiting_broker") return { why: `Waiting for ${file.data.broker.firm} to reply`, next: "Nothing to do yet" };
  return {
    why: gap ? `${missing} is missing, but can't change the outcome` : "Nothing is missing",
    next: "Quote, decline or refer",
  };
}

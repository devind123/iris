import type { Case, Role } from "./types";

/** Whether this file has something for this role to do right now. */
export function needsRole(file: Case, role: Role) {
  if (role === "assistant") return file.status === "failed" || (file.status !== "working" && file.status !== "decided" && (file.data.draft !== null || file.data.tasks.length > 0));
  return file.status === "ready" && file.route === role;
}

/** Why a file is where it is, in words a person can act on. */
export function reasonFor(file: Case, role: Role): { why: string; next: string } {
  const gaps = file.data.assessment?.gaps ?? [];
  const holds = gaps.filter((g) => g.result === "blocking");
  const later = gaps.filter((g) => g.result === "non_blocking");
  const name = (list: typeof gaps) => {
    const g = list[0];
    if (!g) return "";
    return `${g.field}${g.subject ? ` of the ${g.subject.split(",")[0].toLowerCase()}` : ""}${list.length > 1 ? ` and ${list.length - 1} more` : ""}`;
  };
  const decides = holds.length === 1 && /(sprinklers|locations)$/i.test(holds[0].field) ? "decide" : "decides";
  const task = file.data.tasks[0];
  if (file.status === "working") return { why: "Iris is reading the documents", next: "Nothing to do yet" };
  if (file.status === "failed") return { why: "The AI models didn't answer. The submission is safe", next: role === "assistant" ? "Try again" : "An assistant will try again" };
  if (file.status === "decided") return { why: `Decided by ${file.decision?.by}`, next: "View the record" };
  if (role === "assistant" && task) return task.kind === "confirm"
    ? { why: `Found in the property records, and it decides the outcome`, next: `Confirm the ${name(holds.filter((g) => g.id === task.gap)).toLowerCase()}` }
    : { why: "Unclear in the document, and it decides the outcome", next: `Check the ${name(holds.filter((g) => g.id === task.gap)).toLowerCase()}` };
  if (role === "assistant" && file.data.draft) return holds.length
    ? { why: `${name(holds)} ${decides} the outcome`, next: "Approve the broker request" }
    : { why: `${name(later)} is missing, but nothing is on hold`, next: "Approve the broker request" };
  if (file.status === "waiting_broker") return { why: `Waiting for ${file.data.broker.firm} to reply`, next: "Nothing to do yet" };
  if (file.status === "blocked") return { why: `${name(holds)} ${decides} the outcome`, next: task ? "An assistant is checking it" : "An assistant approves the broker request" };
  return { why: later.length ? `${name(later)} is missing, but can't change the outcome` : "Nothing is missing", next: "Quote, decline or refer" };
}

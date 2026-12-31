import type { Tone } from "@/components/ui/tag";
import { ACTION_LABEL } from "./format";
import { PEOPLE } from "./people";
import { reasonFor, shortReason } from "./reasons";
import type { Action, Case, Role } from "./types";
import { percentile, workingHours } from "./working-time";

/** Whether this file has something for this role to do right now. */
export function needsRole(file: Case, role: Role) {
  if (role === "assistant") return file.status === "failed" || (file.status !== "working" && file.status !== "decided" && (file.data.draft !== null || file.data.tasks.length > 0));
  return file.status === "ready" && file.route === role;
}

/** The person a file is assigned to. Nobody, while Iris is still reading it. */
export function assigneeOf({ status, route, decision }: Pick<Case, "status" | "route" | "decision">): { name: string; title: string } | null {
  if (status === "working") return null;
  if (status === "decided" && decision) return { name: decision.by, title: PEOPLE[decision.role].title };
  return PEOPLE[status === "ready" ? route : "assistant"];
}

export type Row = {
  /** What Iris recommends, or that it can't yet. A person's decision is shown beside their name. */
  outcome: Action | "hold" | "reading";
  label: string;
  tone: Tone;
  /** The rule or fact behind it, in a few words and in full. */
  short: string;
  reason: string;
  /** What happens next, as a button for the person who has it. */
  action: string;
  /** Who has the file, and what they are. */
  holder: string;
  title: string;
};

/** Everything a list needs to say about a file, already sorted by kind. */
export function rowFor(file: Case, role: Role): Row {
  const { data, status, decision } = file;
  const gaps = data.assessment?.gaps ?? [];
  const holds = gaps.filter((g) => g.result === "blocking");
  const rec = data.assessment?.recommendation?.action;
  const task = data.tasks[0];

  if (status === "working") return { outcome: "reading", label: "Reading", tone: "plain", short: "In progress", reason: "Iris is reading the documents.", action: "Watch", holder: "Iris", title: "Reading" };
  if (status === "failed") return { outcome: "hold", label: "Not read yet", tone: "person", short: "The AI was busy", reason: "The AI was busy, so the documents still need reading.", action: "Try again", holder: PEOPLE.assistant.name, title: "Assistant" };
  if (status === "decided" && decision) {
    const said = rec ?? decision.action;
    return { outcome: said, label: ACTION_LABEL[said], tone: said, short: shortReason(data), reason: reasonFor(file), action: "View", holder: decision.by, title: `Decided to ${decision.action}` };
  }

  const asAssistant = role === "assistant" && needsRole(file, role);
  const action = asAssistant ? (task ? (task.kind === "confirm" ? "Confirm" : "Check") : "Approve") : needsRole(file, role) ? "Review" : "View";
  if (rec && !holds.length) {
    return { outcome: rec, label: ACTION_LABEL[rec], tone: rec, short: shortReason(data), reason: reasonFor(file), action, holder: PEOPLE[asAssistant ? "assistant" : file.route].name, title: asAssistant ? "Assistant" : PEOPLE[file.route].title };
  }
  const withBroker = status === "waiting_broker";
  return {
    outcome: "hold", label: withBroker ? "Waiting for broker" : "On hold", tone: withBroker ? "plain" : "person", short: shortReason(data), reason: reasonFor(file), action,
    holder: withBroker ? data.broker.firm : PEOPLE.assistant.name, title: withBroker ? "Broker" : "Assistant",
  };
}

/** Working hours from arrival to the decision, or to now while the file is open. */
export const hoursOpen = (file: Case, now = new Date()) => workingHours(file.receivedAt, file.decision ? new Date(file.decision.at) : now);

/** Files that reached a decision maker while a detail was still missing, because the gap test showed it can't matter. */
export const waitAvoided = ({ status, data }: Case) =>
  (status === "ready" || status === "decided") && !data.asked.some((id) => data.settled[id]) && (data.assessment?.gaps ?? []).some((g) => g.why === "missing" && g.result === "non_blocking");

/** The headline numbers on the dashboard. */
export function summarise(cases: Case[], now = new Date()) {
  const decided = cases.filter((c) => c.status === "decided" && c.decision);
  const open = cases.filter((c) => c.status !== "decided");
  return {
    decided: decided.length,
    medianDecision: percentile(decided.map((c) => hoursOpen(c)), 0.5),
    oldest: open.length ? open.reduce((a, b) => (b.receivedAt < a.receivedAt ? b : a)) : null,
    oldestHours: open.length ? Math.max(...open.map((c) => hoursOpen(c, now))) : 0,
    avoided: cases.filter(waitAvoided),
  };
}

import type { Tone } from "@/components/ui/tag";
import { ACTION_LABEL } from "./format";
import { PEOPLE } from "./people";
import type { Action, Case, Role } from "./types";

/** Whether this file has something for this role to do right now. */
export function needsRole(file: Case, role: Role) {
  if (role === "assistant") return file.status === "failed" || (file.status !== "working" && file.status !== "decided" && (file.data.draft !== null || file.data.tasks.length > 0));
  return file.status === "ready" && file.route === role;
}

export const STAGES = [
  { id: "assistant", name: "With assistants" },
  { id: "broker", name: "With brokers" },
  { id: "underwriter", name: "With underwriters" },
  { id: "decided", name: "Decided" },
] as const;
export type Stage = (typeof STAGES)[number]["id"];
export const stageOf = (file: Case): Stage =>
  file.status === "decided" ? "decided" : file.status === "ready" ? "underwriter" : file.status === "waiting_broker" ? "broker" : "assistant";

export type Row = {
  /** What Iris recommends, or that the file is on hold. */
  outcome: Action | "hold" | "reading";
  label: string;
  tone: Tone;
  /** The state of anything missing, in a few words. */
  note: string;
  settled: boolean;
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
  const later = gaps.filter((g) => g.result === "non_blocking");
  const rec = data.assessment?.recommendation?.action;
  const task = data.tasks[0];
  const field = (id: string) => (gaps.find((g) => g.id === id)?.field ?? "value").toLowerCase();

  if (status === "working") return { outcome: "reading", label: "Reading", tone: "plain", note: "Iris is on it", settled: true, action: "Watch", holder: "Iris", title: "Reading" };
  if (status === "failed") return { outcome: "hold", label: "Not read yet", tone: "person", note: "The AI was busy", settled: false, action: "Try again", holder: PEOPLE.assistant.name, title: "Assistant" };
  if (status === "decided" && decision) return { outcome: decision.action, label: ACTION_LABEL[decision.action], tone: decision.action, note: "Decided", settled: true, action: "View", holder: decision.by, title: PEOPLE[decision.role].title };

  const asAssistant = role === "assistant" && needsRole(file, role);
  const action = asAssistant ? (task ? (task.kind === "confirm" ? "Confirm" : "Check") : "Approve") : needsRole(file, role) ? "Decide" : "View";
  if (rec && !holds.length) {
    return { outcome: rec, label: ACTION_LABEL[rec], tone: rec, settled: !later.length, action, holder: PEOPLE[asAssistant ? "assistant" : file.route].name, title: asAssistant ? "Assistant" : PEOPLE[file.route].title,
      note: later.length ? `${later[0].field} missing, harmless` : "Nothing missing" };
  }
  const more = holds.length > 1 ? ` and ${holds.length - 1} more` : "";
  return {
    outcome: "hold", label: status === "waiting_broker" ? "Waiting" : "On hold", tone: status === "waiting_broker" ? "plain" : "person", settled: false, action,
    holder: status === "waiting_broker" ? data.broker.firm : PEOPLE.assistant.name, title: status === "waiting_broker" ? "Broker" : "Assistant",
    note: task ? (task.kind === "confirm" ? `Confirm ${field(task.gap)}` : `Check ${field(task.gap)}`) : `${holds[0]?.field ?? "A detail"}${more} needed`,
  };
}

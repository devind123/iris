import type { Assessment } from "@/engine/assess";
import type { Submission } from "@/engine/submission";

export type Role = "assistant" | "underwriter" | "senior" | "cuo" | "compliance";
/** The roles that can decide a file. */
export type Decider = "underwriter" | "senior" | "cuo";
export type Action = "quote" | "decline" | "refer";

/** Points at one value inside one document. A sheet key is "row.column"; a page key is "page:x,y,w,h" in percent. */
export type SourceRef = { doc: string; key: string; where: string; /** More places in the same document, when a fact comes from several rows. */ also?: string[] };

/** Something the person deciding should know. `why` explains which source was trusted when two disagree. */
export type Notice = { text: string; why: string | null; sources: SourceRef[]; /** The gap it is about, if any. */ gap: string | null };
/** A pattern across the facts. The words come from the documents and the totals from code. */
export type Insight = { text: string; sources: SourceRef[] };

export type Doc = { id: string; name: string } & (
  | { kind: "pages"; pages: number; scan: boolean }
  | { kind: "sheet"; columns: string[]; rows: { key: string; cells: string[] }[] }
  | { kind: "email"; lines: { key: string; text: string }[] }
  | { kind: "unreadable"; reason: string }
);

export type Fact = { id: string; label: string; value: string; note?: string; source: SourceRef | null };
export type EntryField = { label: string; value: string | null; status: "matched" | "confirmed" | "unverified" | "missing"; source: SourceRef | null };
export type Question = { gap: string; question: string };
export type Draft = { subject: string; body: string; /** One question for each gap it asks about. */ questions: Question[] };
/** What the broker typed for each question, before anyone has interpreted it. */
export type Reply = { answers: (Question & { answer: string })[]; files: string[] };

/** Something only a person can settle, for an assistant. */
export type Task = { gap: string; question: string; options: { label: string; value: string }[]; source: SourceRef | null } & (
  | { kind: "check" }
  /** A value found in the property records, waiting for one click. */
  | { kind: "confirm"; from: string }
);

export type Lookup = { building: string; address: string; found: { built: number; source: string } | null };
export type RunInfo = { mode: "recorded" | "live"; calls: number; failed: number; seconds: number };

/** Everything known about a submission. Status and route live in their own columns. */
export type CaseData = {
  /** Which sample it came from, so its files can be found. Null for uploads. */
  sampleId: string | null;
  insured: string;
  business: string | null;
  broker: { firm: string; contact: string; email: string };
  states: string[];
  locations: number;
  /** Total insured value in US dollars, from what could be read. */
  tiv: number;
  startDate: string | null;
  /** Null until the documents have been read. */
  submission: Submission | null;
  assessment: Assessment | null;
  sources: Record<string, SourceRef>;
  addresses: Record<string, string>;
  /** Gap ids a person has settled, with who and how. */
  settled: Record<string, string>;
  /** Gaps a person has said to take to the broker. */
  askBroker: string[];
  summary: string | null;
  facts: Fact[];
  entry: EntryField[];
  documents: Doc[];
  notices: Notice[];
  /** Null when the brief writer found no pattern. */
  insight: Insight | null;
  lookups: Lookup[];
  tasks: Task[];
  /** A broker request waiting for an assistant to approve it. */
  draft: Draft | null;
  /** Gaps already asked about, so the broker is never asked twice. */
  asked: string[];
  /** Values settled by a person or the broker, as given, so they survive a second reading of the files. */
  answers: Record<string, string>;
  /** What the broker said last time, for gaps that need a follow-up. */
  unclear: Record<string, string>;
  /** A broker reply the agent has not worked through yet. */
  reply: Reply | null;
  handedOver: boolean;
  /** Who a person referred the file to. New facts never undo that. */
  referredTo?: Decider;
  run: RunInfo;
};

export type CaseStatus = "working" | "failed" | "blocked" | "waiting_broker" | "ready" | "decided";
export type Decision = { action: "quote" | "decline"; reason: string; by: string; role: Decider; at: string };
export type Case = { id: string; status: CaseStatus; route: Decider; data: CaseData; decision: Decision | null; receivedAt: Date };

export type Message = {
  id: string; caseId: string; direction: "in" | "out"; sender: string; recipient: string; subject: string; body: string; attachments: string[]; at: Date;
  /** The broker's private link, on requests that have one. */
  link: string | null;
  /** False until someone opens it. */
  read: boolean;
};
/** Where an answer came from: a place in a document, or another part of the case. */
export type AnswerSource = { ref: SourceRef } | { tab: "brief" | "emails" | "record"; label: string };
/** One question about a file, and what Iris answered. */
export type Turn = { id: string; question: string; answer: string; sources: AnswerSource[]; view: View | null; tests: WhatIf[] };
/** A table or chart in an answer. Code checks every figure and does the adding up. */
export type View = { kind: "table"; title: string; columns: string[]; rows: string[][] } | { kind: "bars" | "columns"; title: string; money: boolean; items: { label: string; value: number }[] };
/** A change Iris tried on a copy of the file, and what the real rules said. Null when it couldn't be tried. */
export type WhatIf = { change: string; outcome: Action | "hold" | null; note: string };
export type CaseEvent = { id: string; at: Date; actor: string; title: string; detail: string | null };

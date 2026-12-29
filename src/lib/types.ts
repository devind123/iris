import type { Assessment } from "@/engine/assess";
import type { Submission } from "@/engine/submission";

export type Role = "assistant" | "underwriter" | "senior" | "cuo" | "compliance";
/** The roles that can decide a file. */
export type Decider = "underwriter" | "senior" | "cuo";
export type Action = "quote" | "decline" | "refer";

/** Points at one value inside one document. A sheet key is "row.column"; a page key is "page:x,y,w,h" in percent. */
export type SourceRef = { doc: string; key: string; where: string };

export type Doc = { id: string; name: string } & (
  | { kind: "pages"; pages: number; scan: boolean }
  | { kind: "sheet"; columns: string[]; rows: { key: string; cells: string[] }[] }
  | { kind: "unreadable"; reason: string }
);

export type Fact = { id: string; label: string; value: string; note?: string; source: SourceRef | null };
export type EntryField = { label: string; value: string | null; status: "matched" | "confirmed" | "unverified" | "missing"; source: SourceRef | null };
export type Draft = { subject: string; body: string; /** The gaps it asks about. */ gaps: string[] };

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
  notices: { text: string; source: SourceRef | null }[];
  lookups: Lookup[];
  tasks: Task[];
  /** A broker request waiting for an assistant to approve it. */
  draft: Draft | null;
  /** Gaps already asked about, so the broker is never asked twice. */
  asked: string[];
  handedOver: boolean;
  run: RunInfo;
};

export type CaseStatus = "working" | "failed" | "blocked" | "waiting_broker" | "ready" | "decided";
export type Decision = { action: "quote" | "decline"; reason: string; by: string; role: Decider; at: string };
export type Case = { id: string; status: CaseStatus; route: Decider; data: CaseData; decision: Decision | null; receivedAt: Date };

export type Message = {
  id: string; caseId: string; direction: "in" | "out"; sender: string; recipient: string; subject: string; body: string; attachments: string[]; at: Date;
};
export type CaseEvent = { id: string; at: Date; actor: string; title: string; detail: string | null };

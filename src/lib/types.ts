export type Role = "assistant" | "underwriter" | "senior" | "cuo" | "compliance";
/** The roles that can decide a file. */
export type Decider = "underwriter" | "senior" | "cuo";
export type Action = "quote" | "decline" | "refer";

/** Points at one value inside one document. */
export type SourceRef = { doc: string; key: string; where: string };

export type Doc = { id: string; name: string; title: string } & (
  | { kind: "form"; sections: { title: string; rows: { key: string; label: string; value: string }[] }[] }
  | { kind: "sheet"; columns: string[]; rows: { key: string; cells: string[] }[] }
  | { kind: "note"; paragraphs: { key: string; text: string }[] }
);

export type Fact = { label: string; value: string; note?: string; source: SourceRef };

export type Gap = {
  id: string;
  field: string;
  subject: string;
  result: "blocking" | "non_blocking" | "not_needed";
  /** One sentence a person can check. */
  finding: string;
  /** What the rules return across the possible values, in order, with no holes. */
  sweep: { unit: string; segments: { from: number; to: number; outcome: Action }[] };
};

export type EntryField = {
  label: string;
  value: string | null;
  status: "matched" | "unverified" | "missing";
  source?: SourceRef;
};

export type Draft = { subject: string; body: string; blocking: boolean };

/** Everything known about a submission. Status and route live in their own columns. */
export type CaseData = {
  insured: string;
  business: string;
  broker: { firm: string; contact: string; email: string };
  states: string;
  locations: number;
  /** Total insured value in US dollars. */
  tiv: number;
  startDate: string;
  recommendation: { action: Action; reason: string } | null;
  facts: Fact[];
  gaps: Gap[];
  entry: EntryField[];
  documents: Doc[];
  /** A broker request waiting for an assistant to approve it. */
  draft: Draft | null;
  /** True while the content was written by hand rather than by the agents. */
  sample: boolean;
};

export type CaseStatus = "blocked" | "waiting_broker" | "ready" | "decided";

export type Decision = { action: "quote" | "decline"; reason: string; by: string; role: Decider; at: string };

export type Case = {
  id: string;
  status: CaseStatus;
  route: Decider;
  data: CaseData;
  decision: Decision | null;
  receivedAt: Date;
};

export type Message = {
  id: string;
  caseId: string;
  direction: "in" | "out";
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  attachments: string[];
  at: Date;
};

export type CaseEvent = {
  id: string;
  at: Date;
  actor: string;
  title: string;
  detail: string | null;
};

import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CaseData, CaseStatus, Decider } from "@/lib/types";

/* The nine sample submissions, and a saved real run of each one. Saved runs let
   a reviewer see every case at once, even when the free AI models are busy. */

export type Mail = { from: string; address: string; subject: string; body: string; attachments: string[] };
export type Recorded = {
  id: string;
  /** When the real run was made. */
  recordedAt: string;
  status: CaseStatus;
  route: Decider;
  data: CaseData;
  events: { afterMs: number; actor: string; title: string; detail: string | null; data: unknown }[];
};

const ROOT = join(process.cwd(), "samples");
const json = <T,>(...path: string[]): T => JSON.parse(readFileSync(join(ROOT, ...path), "utf8"));

export const sampleMail = (id: string) => json<Mail>("files", id, "email.json");
export const sampleFile = (id: string, name: string) => new Uint8Array(readFileSync(join(ROOT, "files", id, name)));

let recorded: Recorded[] | null = null;
export function recordedRuns(): Recorded[] {
  recorded ??= readdirSync(join(ROOT, "recorded")).filter((f) => f.endsWith(".json")).map((f) => {
    const r = json<Recorded>("recorded", f);
    // Fields added since a run was saved start empty.
    return { ...r, data: { ...emptyCase(sampleMail(r.id), r.id), ...r.data } };
  });
  return recorded;
}

/** How long before "now" each sample arrives in a new visitor's inbox, in working minutes. */
export const ARRIVED: Record<string, number> = {
  "harrow-coffee-houses": 171, "orrin-cold-storage": 128, "lakefront-self-storage": 96, "kessler-machine-shop": 71, "ridgeway-foods": 58,
  "delmar-print-works": 34, "benning-hotels": 27, "marlow-textiles": 19, "tolland-furniture": 12,
};

export function emptyCase(mail: Mail, sampleId: string | null): CaseData {
  const [contact, ...firm] = mail.from.split(", ");
  return {
    sampleId, insured: mail.subject.replace(/^((re|fwd?|new submission|new business|submission)\s*:\s*)+/i, "").slice(0, 80) || "New submission", business: null,
    broker: { firm: firm.join(", ") || contact, contact, email: mail.address }, states: [], locations: 0, tiv: 0, startDate: null,
    submission: null, assessment: null, sources: {}, addresses: {}, settled: {}, askBroker: [], summary: null, facts: [], entry: [], documents: [], notices: [], insight: null, lookups: [], tasks: [],
    draft: null, asked: [], answers: {}, unclear: {}, reply: null, handedOver: false, run: { mode: "live", calls: 0, failed: 0, seconds: 0 },
  };
}

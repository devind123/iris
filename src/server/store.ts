import "server-only";
import { assess } from "@/engine/assess";
import type { Submission } from "@/engine/submission";
import { isDecider, referTo, routeFor } from "@/lib/authority";
import { ACTION_LABEL, isoDay } from "@/lib/format";
import { PEOPLE } from "@/lib/people";
import type { Action, Case, CaseData, CaseEvent, Decision, Message, Role } from "@/lib/types";
import type { Db, Sql } from "./db";
import { SAMPLES } from "./seed";

/** A problem the person can do something about. Its message is shown on screen. */
export class UserError extends Error {}

const CASE = `id, status, route, data, decision, received_at as "receivedAt"`;
const MESSAGE = `id::text, case_id as "caseId", direction, sender, recipient, subject, body, attachments, at`;

const record = (sql: Sql, workspace: string, caseId: string, actor: string, title: string, detail?: string, at = new Date(), data?: unknown) =>
  sql.query(`insert into events (workspace_id, case_id, actor, title, detail, at, data) values ($1,$2,$3,$4,$5,$6,$7)`,
    [workspace, caseId, actor, title, detail ?? null, at, data === undefined ? null : JSON.stringify(data)]);

/** One line for the case record. The full result is stored beside it. */
function assessmentNote({ assessment: a }: CaseData) {
  const holding = a.gaps.filter((g) => g.result === "blocking").length;
  const tested = a.capped ? "Too many combinations to test" : `Tested ${a.combinations} ${a.combinations === 1 ? "combination" : "combinations"}`;
  const outcome = a.recommendation ? `Recommends ${a.recommendation.action}` : `${holding} missing ${holding === 1 ? "detail decides" : "details decide"} the outcome`;
  return `${outcome}. ${tested} with appetite guide version ${a.rulesVersion}.`;
}

const byline = (role: Role) => `${PEOPLE[role].name}, ${PEOPLE[role].title}`;

export function createStore(db: Db) {
  return {
    /** Gives a new visitor their own copy of the samples. Safe to call at the same time twice. */
    async ensureWorkspace(workspace: string) {
      await db.transaction(async (sql) => {
        const made = await sql.query(`insert into workspaces (id) values ($1) on conflict do nothing returning id`, [workspace]);
        if (!made.rows.length) return;
        for (const s of SAMPLES) {
          const received = new Date(Date.now() - s.minutesAgo * 60_000);
          const submission: Submission = { ...s.submission, received: isoDay(received) };
          const data: CaseData = { ...s.data, submission, assessment: assess(submission) };
          await sql.query(`insert into cases (workspace_id, id, status, route, data, received_at) values ($1,$2,$3,$4,$5,$6)`,
            [workspace, s.id, data.assessment.recommendation ? "ready" : "blocked", routeFor(data.tiv), JSON.stringify(data), received]);
          await sql.query(
            `insert into messages (workspace_id, case_id, direction, sender, recipient, subject, body, attachments, at) values ($1,$2,'in',$3,$4,$5,$6,$7,$8)`,
            [workspace, s.id, `${s.data.broker.contact}, ${s.data.broker.firm}`, "submissions@tarnfield.example", s.email.subject, s.email.body,
              JSON.stringify(s.data.documents.map((d) => d.name)), received]);
          for (const e of s.events) {
            await record(sql, workspace, s.id, e.actor, e.title, e.detail, new Date(received.getTime() + e.after * 60_000));
          }
          await record(sql, workspace, s.id, "Rules and gap test", "Checked against the appetite guide", assessmentNote(data), new Date(received.getTime() + 3 * 60_000),
            { submission, assessment: data.assessment });
        }
      });
    },

    listCases: async (workspace: string) =>
      (await db.query<Case>(`select ${CASE} from cases where workspace_id = $1 order by received_at`, [workspace])).rows,

    getCase: async (workspace: string, id: string) =>
      (await db.query<Case>(`select ${CASE} from cases where workspace_id = $1 and id = $2`, [workspace, id])).rows[0] ?? null,

    listInbox: async (workspace: string) =>
      (await db.query<Message>(`select ${MESSAGE} from messages where workspace_id = $1 and direction = 'in' order by at desc`, [workspace])).rows,

    listThread: async (workspace: string, id: string) =>
      (await db.query<Message>(`select ${MESSAGE} from messages where workspace_id = $1 and case_id = $2 order by at, id`, [workspace, id])).rows,

    listEvents: async (workspace: string, id: string) =>
      (await db.query<CaseEvent>(`select id::text, at, actor, title, detail from events where workspace_id = $1 and case_id = $2 order by at, id`, [workspace, id])).rows,

    async decide(workspace: string, id: string, role: Role, action: Action, reason: string) {
      const why = reason.trim();
      if (!why) throw new UserError("Add a reason. It goes in the case record.");
      if (!isDecider(role)) throw new UserError("Only underwriters and the CUO can decide a file.");
      await db.transaction(async (sql) => {
        const file = (await sql.query<Case>(`select ${CASE} from cases where workspace_id = $1 and id = $2 for update`, [workspace, id])).rows[0];
        if (!file) throw new UserError("This case no longer exists.");
        if (file.status === "decided") throw new UserError("This file has already been decided. Refresh to see the decision.");
        if (file.status !== "ready") throw new UserError("This file is waiting for a detail that decides the outcome.");
        if (file.route !== role) throw new UserError(`This file is with the ${PEOPLE[file.route].title.toLowerCase()}.`);

        if (action === "refer") {
          const next = referTo(role, file.data.tiv);
          if (!next) throw new UserError("There is nobody above the CUO to refer to.");
          await sql.query(`update cases set route = $3 where workspace_id = $1 and id = $2`, [workspace, id, next]);
          await record(sql, workspace, id, byline(role), `Referred to ${PEOPLE[next].name}, ${PEOPLE[next].title}`, why);
          return;
        }
        const decision: Decision = { action, reason: why, by: PEOPLE[role].name, role, at: new Date().toISOString() };
        await sql.query(`update cases set status = 'decided', decision = $3 where workspace_id = $1 and id = $2`, [workspace, id, JSON.stringify(decision)]);
        const { recommendation, rulesVersion } = file.data.assessment;
        const suggested = recommendation?.action;
        await record(sql, workspace, id, byline(role), `Decision: ${ACTION_LABEL[action]}`,
          suggested && suggested !== action ? `${why} (Recommendation was ${ACTION_LABEL[suggested].toLowerCase()}.)` : why, new Date(), { recommendation, rulesVersion });
      });
    },

    async sendRequest(workspace: string, id: string, role: Role, body: string) {
      const text = body.trim();
      if (role !== "assistant") throw new UserError("An underwriting assistant approves broker requests.");
      if (!text) throw new UserError("The email is empty.");
      await db.transaction(async (sql) => {
        const file = (await sql.query<Case>(`select ${CASE} from cases where workspace_id = $1 and id = $2 for update`, [workspace, id])).rows[0];
        const draft = file?.data.draft;
        if (!file || !draft) throw new UserError("This request has already been sent.");
        await sql.query(
          `insert into messages (workspace_id, case_id, direction, sender, recipient, subject, body) values ($1,$2,'out',$3,$4,$5,$6)`,
          [workspace, id, "Tarnfield Commercial Insurance", `${file.data.broker.contact}, ${file.data.broker.firm}`, draft.subject, text]);
        await sql.query(
          `update cases set data = $3, status = case when status = 'blocked' then 'waiting_broker' else status end where workspace_id = $1 and id = $2`,
          [workspace, id, JSON.stringify({ ...file.data, draft: null })]);
        await record(sql, workspace, id, byline(role), "Broker request approved and sent",
          `${text === draft.body.trim() ? "Sent as drafted" : "Edited before sending"}, to the stand-in outbox`);
      });
    },
  };
}
export type Store = ReturnType<typeof createStore>;

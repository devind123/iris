import "server-only";
import { settleFact } from "@/agents/settle";
import { isDecider, referTo, routeFor } from "@/lib/authority";
import { ACTION_LABEL } from "@/lib/format";
import { PEOPLE } from "@/lib/people";
import { workingHoursBefore } from "@/lib/working-time";
import type { Action, Case, CaseData, CaseEvent, CaseStatus, Decider, Decision, Message, Question, Role, Turn } from "@/lib/types";
import type { Db, Sql } from "./db";
import { ARRIVED, emptyCase, recordedRuns, sampleFile, sampleMail, type Mail } from "./samples";

/** A problem the person can do something about. Its message is shown on screen. */
export class UserError extends Error {}

/* The free AI allowance is shared, so each kind of use has a daily limit: for a visitor, for a
   network, because a visitor is only a cookie, and for everyone. An office can share a network,
   so that limit is generous. */
export const LIVE_LIMITS = { perVisitor: 8, perNetwork: 30, perDay: 60 };
export const ASK_LIMITS = { perVisitor: 25, perNetwork: 100, perDay: 200 };
/** Times the agent picks a file up again, after a person's answer or a broker's reply. */
export const STEP_LIMITS = { perVisitor: 40, perNetwork: 120, perDay: 240 };
/** Workspaces, and everything in them, are deleted after this many days. */
export const KEEP_DAYS = 30;
/** Samples that arrived longer ago than this, in working minutes, have already been opened. */
const READ_AFTER = 60;
type Who = { workspace: string; /** A hash of the visitor's address, when there is one. */ network?: string | null };
type Used = { mine: number; near: number; all: number };
const COUNT = `count(*) filter (where workspace_id = $1)::int as mine, count(*) filter (where network = $2)::int as near, count(*)::int as all`;
const runsUsed = async (sql: Sql, { workspace, network }: Who, kind: "start" | "step") =>
  (await sql.query<Used>(`select ${COUNT} from live_runs where kind = $3 and at > now() - interval '24 hours'`, [workspace, network ?? null, kind])).rows[0];

/** Takes a place in today's allowance for one agent run. One at a time, so two requests can't both take the last place. */
async function takeRun(sql: Sql, who: Who, kind: "start" | "step") {
  await sql.query(`select pg_advisory_xact_lock(4748)`);
  const used = await runsUsed(sql, who, kind);
  const limits = kind === "start" ? LIVE_LIMITS : STEP_LIMITS;
  if (used.mine >= limits.perVisitor) throw new UserError(kind === "start" ? `You have used today's ${limits.perVisitor} live runs. The other files still work.` : "This workspace has used today's AI allowance. It returns tomorrow.");
  if (used.near >= limits.perNetwork || used.all >= limits.perDay) throw new UserError("Today's free AI allowance is used up. The other files still work, and live runs return tomorrow.");
  await sql.query(`insert into live_runs (workspace_id, network, kind) values ($1,$2,$3)`, [who.workspace, who.network ?? null, kind]);
}
const LINK_DAYS = 14;
const INBOX = "submissions@tarnfield.example";
const CASE = `id, status, route, data, decision, received_at as "receivedAt"`;
const MESSAGE = `id::text, case_id as "caseId", direction, sender, recipient, subject, body, attachments, at, link, read_at is not null as read`;

const record = (sql: Sql, workspace: string, caseId: string, actor: string, title: string, detail?: string | null, at = new Date(), data?: unknown) =>
  sql.query(`insert into events (workspace_id, case_id, actor, title, detail, at, data) values ($1,$2,$3,$4,$5,$6,$7)`,
    [workspace, caseId, actor, title, detail ?? null, at, data === undefined || data === null ? null : JSON.stringify(data)]);

const byline = (role: Role) => `${PEOPLE[role].name}, ${PEOPLE[role].title}`;

const addCase = async (sql: Sql, ws: string, c: { id: string; status: CaseStatus; route: Decider; data: CaseData; mail: Mail; received: Date }) => {
  await sql.query(`insert into cases (workspace_id, id, status, route, data, received_at) values ($1,$2,$3,$4,$5,$6)`, [ws, c.id, c.status, c.route, JSON.stringify(c.data), c.received]);
  await sql.query(`insert into messages (workspace_id, case_id, direction, sender, recipient, subject, body, attachments, at) values ($1,$2,'in',$3,$4,$5,$6,$7,$8)`,
    [ws, c.id, c.mail.from, INBOX, c.mail.subject, c.mail.body, JSON.stringify(c.mail.attachments), c.received]);
  await record(sql, ws, c.id, c.mail.from, "Submission received", `${c.mail.attachments.length} ${c.mail.attachments.length === 1 ? "attachment" : "attachments"}`, c.received);
};

export function createStore(db: Db) {
  /** Loads a case for a change by a person, and makes sure the agent isn't working on it. */
  const forChange = async (sql: Sql, ws: string, id: string) => {
    const file = (await sql.query<Case>(`select ${CASE} from cases where workspace_id = $1 and id = $2 for update`, [ws, id])).rows[0];
    if (!file) throw new UserError("This case no longer exists.");
    if (file.status === "decided") throw new UserError("This file has already been decided. Refresh to see the decision.");
    if (file.status === "working") throw new UserError("Iris is still working on this file. Try again in a moment.");
    return file;
  };

  return {
    /** Gives a new visitor their own copy of the samples, and says whether it did. Safe to call at the same time twice. */
    async ensureWorkspace(workspace: string): Promise<boolean> {
      return db.transaction(async (sql) => {
        const made = await sql.query(`insert into workspaces (id) values ($1) on conflict do nothing returning id`, [workspace]);
        if (!made.rows.length) return false;
        for (const r of recordedRuns()) {
          const received = workingHoursBefore(new Date(), (ARRIVED[r.id] ?? 60) / 60);
          await addCase(sql, workspace, { ...r, mail: sampleMail(r.id), received });
          if ((ARRIVED[r.id] ?? 60) > READ_AFTER) await sql.query(`update messages set read_at = now() where workspace_id = $1 and case_id = $2`, [workspace, r.id]);
          for (const e of r.events) await record(sql, workspace, r.id, e.actor, e.title, e.detail, new Date(received.getTime() + e.afterMs), e.data);
        }
        return true;
      });
    },

    /** Deletes workspaces that have expired, a few at a time, with every file, email and record in them. */
    async clearExpired(): Promise<number> {
      return db.transaction(async (sql) => {
        if (!(await sql.query<{ mine: boolean }>(`select pg_try_advisory_xact_lock(4750) as mine`)).rows[0].mine) return 0;
        const old = (await sql.query<{ id: string }>(`select id from workspaces where created_at < now() - make_interval(days => $1) order by created_at limit 25`, [KEEP_DAYS])).rows.map((w) => w.id);
        if (old.length) {
          await sql.query(`select set_config('iris.clearing', 'on', true)`);
          for (const table of ["broker_links", "questions", "files", "messages", "events", "cases"]) await sql.query(`delete from ${table} where workspace_id = any($1::uuid[])`, [old]);
          await sql.query(`delete from workspaces where id = any($1::uuid[])`, [old]);
        }
        await sql.query(`delete from live_runs where at < now() - interval '2 days'`);
        await sql.query(`update questions set network = null where network is not null and at < now() - interval '2 days'`);
        return old.length;
      });
    },

    /** Opens a new case for the agents. Limits keep the free AI allowance for everyone. */
    async openLive(who: Who, input: { sampleId: string } | { mail: Mail; files: { name: string; bytes: Uint8Array }[] }): Promise<string> {
      return db.transaction(async (sql) => {
        const ws = who.workspace;
        await takeRun(sql, who, "start");
        const sampleId = "sampleId" in input ? input.sampleId : null;
        if (sampleId && !recordedRuns().some((r) => r.id === sampleId)) throw new UserError("That sample doesn't exist.");
        const mail = "mail" in input ? input.mail : sampleMail(sampleId!);
        const id = `${sampleId ?? "upload"}-${crypto.randomUUID().slice(0, 6)}`;
        const data = emptyCase(mail, sampleId);
        await addCase(sql, ws, { id, status: "working", route: routeFor(0), data, mail, received: new Date() });
        if ("files" in input) for (const f of input.files) await sql.query(`insert into files (workspace_id, case_id, name, bytes) values ($1,$2,$3,$4)`, [ws, id, f.name, f.bytes]);
        return id;
      });
    },

    /** How many live runs this visitor can still start, counting the allowance everyone shares. */
    async liveRunsLeft(who: Who) {
      const used = await runsUsed(db, who, "start");
      return Math.max(0, Math.min(LIVE_LIMITS.perVisitor - used.mine, LIVE_LIMITS.perNetwork - used.near, LIVE_LIMITS.perDay - used.all));
    },

    /** What is left of the allowance everyone shares. This is the number on screen. */
    async sharedRuns() {
      const { all } = (await db.query<{ all: number }>(`select count(*)::int as all from live_runs where kind = 'start' and at > now() - interval '24 hours'`)).rows[0];
      return { left: Math.max(0, LIVE_LIMITS.perDay - all), of: LIVE_LIMITS.perDay };
    },

    /** Puts a file back to the agent after a run failed or died. It counts as a live run. */
    async restart(who: Who, id: string) {
      await db.transaction(async (sql) => {
        const file = (await sql.query<{ status: CaseStatus; held: boolean }>(`select status, coalesce(locked_until > now(), false) as held from cases where workspace_id = $1 and id = $2 for update`, [who.workspace, id])).rows[0];
        if (!file) throw new UserError("This case no longer exists.");
        if (file.status !== "failed" && (file.status !== "working" || file.held)) throw new UserError("Iris doesn't need to read this file again.");
        await takeRun(sql, who, "start");
        await sql.query(`update cases set status = 'working', locked_until = null where workspace_id = $1 and id = $2`, [who.workspace, id]);
      });
    },

    /** Takes the case for one agent run. Returns null if another run has it. */
    claim: async (ws: string, id: string) =>
      (await db.query<Case>(`update cases set locked_until = now() + interval '5 minutes', status = 'working' where workspace_id = $1 and id = $2 and status <> 'decided' and (locked_until is null or locked_until < now()) returning ${CASE}`, [ws, id])).rows[0] ?? null,
    save: (ws: string, id: string, data: CaseData, status: CaseStatus, route: Decider) =>
      db.query(`update cases set data = $3, status = $4, route = $5, locked_until = case when $4 = 'working' then now() + interval '5 minutes' else null end where workspace_id = $1 and id = $2 and status <> 'decided'`, [ws, id, JSON.stringify(data), status, route]),
    /** False when a run died without finishing, so a person can start it again. */
    isRunning: async (ws: string, id: string) =>
      (await db.query(`select 1 from cases where workspace_id = $1 and id = $2 and (locked_until > now() or exists (select 1 from events e where e.workspace_id = $1 and e.case_id = $2 and e.at > now() - interval '20 seconds'))`, [ws, id])).rows.length > 0,
    fail: (ws: string, id: string) => db.query(`update cases set status = 'failed', locked_until = null where workspace_id = $1 and id = $2 and status <> 'decided'`, [ws, id]),
    log: (ws: string, id: string, actor: string, title: string, detail?: string, data?: unknown) => record(db, ws, id, actor, title, detail, new Date(), data),

    async getFile(ws: string, file: Case, name: string): Promise<Uint8Array | null> {
      const { sampleId } = file.data;
      if (sampleId && sampleMail(sampleId).attachments.includes(name)) return sampleFile(sampleId, name);
      return (await db.query<{ bytes: Uint8Array }>(`select bytes from files where workspace_id = $1 and case_id = $2 and name = $3`, [ws, file.id, name])).rows[0]?.bytes ?? null;
    },

    listCases: async (workspace: string) =>
      (await db.query<Case>(`select ${CASE} from cases where workspace_id = $1 order by received_at`, [workspace])).rows,
    getCase: async (workspace: string, id: string) =>
      (await db.query<Case>(`select ${CASE} from cases where workspace_id = $1 and id = $2`, [workspace, id])).rows[0] ?? null,
    /** When each file arrived, first got a reply and was decided. A referral is neither. */
    listTimes: async (ws: string) =>
      (await db.query<{ id: string; insured: string; arrived: Date; firstReply: Date | null; decided: Date | null; seconds: number; untouched: boolean }>(
        `select c.id, c.data->>'insured' as insured, c.received_at as arrived, (c.decision->>'at')::timestamptz as decided, (c.data->'run'->>'seconds')::int as seconds,
                least((c.decision->>'at')::timestamptz, (select min(m.at) from messages m where m.workspace_id = c.workspace_id and m.case_id = c.id and m.direction = 'out')) as "firstReply",
                not exists (select 1 from messages m where m.workspace_id = c.workspace_id and m.case_id = c.id and m.sender <> 'Tarnfield Commercial Insurance' and m.subject like 'Reply:%') and c.data->'settled' = '{}'::jsonb as untouched
         from cases c where c.workspace_id = $1 order by c.received_at desc`, [ws])).rows,
    /** Changes whenever anything in the workspace, or in one case, does. Cheap enough to ask for often. */
    stamp: async (ws: string, id: string | null) =>
      (await db.query<{ stamp: string }>(
        `select concat((select max(id) from events where workspace_id = $1 and ($2::text is null or case_id = $2)), '/',
                (select string_agg(status || route, ',' order by id) from cases where workspace_id = $1 and ($2::text is null or id = $2))) as stamp`, [ws, id])).rows[0].stamp,
    listInbox: async (workspace: string) =>
      (await db.query<Message>(`select ${MESSAGE} from messages where workspace_id = $1 and direction = 'in' order by at desc`, [workspace])).rows,
    /** Marks one email as read, or every email of a case. */
    markRead: (ws: string, what: { message: string } | { caseId: string }) =>
      "message" in what
        ? db.query(`update messages set read_at = now() where workspace_id = $1 and id = $2 and read_at is null`, [ws, what.message])
        : db.query(`update messages set read_at = now() where workspace_id = $1 and case_id = $2 and read_at is null`, [ws, what.caseId]),
    countNew: async (ws: string) =>
      (await db.query<{ n: number }>(`select count(*)::int as n from messages where workspace_id = $1 and direction = 'in' and read_at is null`, [ws])).rows[0].n,

    /** Takes a place in today's allowance for one question. */
    async startQuestion({ workspace, network }: Who, caseId: string, question: string): Promise<string> {
      return db.transaction(async (sql) => {
        await sql.query(`select pg_advisory_xact_lock(4749)`);
        const used = (await sql.query<Used>(`select ${COUNT} from questions where at > now() - interval '24 hours'`, [workspace, network ?? null])).rows[0];
        if (used.mine >= ASK_LIMITS.perVisitor) throw new UserError(`You have asked today's ${ASK_LIMITS.perVisitor} questions. More are free tomorrow.`);
        if (used.near >= ASK_LIMITS.perNetwork || used.all >= ASK_LIMITS.perDay) throw new UserError("Iris has reached today's question limit. More are free tomorrow.");
        return (await sql.query<{ id: string }>(`insert into questions (workspace_id, case_id, question, network) values ($1,$2,$3,$4) returning id::text`, [workspace, caseId, question, network ?? null])).rows[0].id;
      });
    },
    answerQuestion: (ws: string, id: string, { answer, sources, view, tests }: Omit<Turn, "id" | "question">) =>
      db.query(`update questions set answer = $3, sources = $4, view = $5, tests = $6 where workspace_id = $1 and id = $2`, [ws, id, answer, JSON.stringify(sources), view && JSON.stringify(view), JSON.stringify(tests)]),
    listQuestions: async (ws: string, caseId: string) =>
      (await db.query<Turn>(`select id::text, question, answer, sources, view, tests from questions where workspace_id = $1 and case_id = $2 and answer is not null order by id`, [ws, caseId])).rows,
    listThread: async (workspace: string, id: string) =>
      (await db.query<Message>(`select ${MESSAGE} from messages where workspace_id = $1 and case_id = $2 order by at, id`, [workspace, id])).rows,
    listEvents: async (workspace: string, id: string) =>
      (await db.query<CaseEvent>(`select id::text, at, actor, title, detail from events where workspace_id = $1 and case_id = $2 order by at, id`, [workspace, id])).rows,

    async decide(workspace: string, id: string, role: Role, action: Action, reason: string) {
      const why = reason.trim();
      if (!why) throw new UserError("Add a reason. It goes in the case record.");
      if (!isDecider(role)) throw new UserError("Only underwriters and the CUO can decide a file.");
      await db.transaction(async (sql) => {
        const file = await forChange(sql, workspace, id);
        if (file.status !== "ready") throw new UserError("This file is waiting for a detail that decides the outcome.");
        if (file.route !== role) throw new UserError(`This file is with the ${PEOPLE[file.route].title.toLowerCase()}.`);

        if (action === "refer") {
          const next = referTo(role, file.data.tiv);
          if (!next) throw new UserError("There is nobody above the CUO to refer to.");
          await sql.query(`update cases set route = $3, data = $4 where workspace_id = $1 and id = $2`, [workspace, id, next, JSON.stringify({ ...file.data, referredTo: next })]);
          await record(sql, workspace, id, byline(role), `Referred to ${PEOPLE[next].name}, ${PEOPLE[next].title}`, why);
          return;
        }
        const decision: Decision = { action, reason: why, by: PEOPLE[role].name, role, at: new Date().toISOString() };
        await sql.query(`update cases set status = 'decided', decision = $3 where workspace_id = $1 and id = $2`, [workspace, id, JSON.stringify(decision)]);
        const suggested = file.data.assessment?.recommendation?.action;
        await record(sql, workspace, id, byline(role), `Decision: ${ACTION_LABEL[action]}`,
          suggested && suggested !== action ? `${why} (Recommendation was ${ACTION_LABEL[suggested].toLowerCase()}.)` : why, new Date(),
          { recommendation: file.data.assessment?.recommendation, rulesVersion: file.data.assessment?.rulesVersion });
        await record(sql, workspace, id, "Policy system (stand-in)", "Policy entry saved", `${file.data.entry.length} fields${file.data.entry.some((f) => f.status === "unverified") ? ", with unverified values marked" : ""}`, new Date(), file.data.entry);
      });
    },

    async sendRequest(workspace: string, id: string, role: Role, body: string) {
      const text = body.trim();
      if (role !== "assistant") throw new UserError("An underwriting assistant approves broker requests.");
      if (!text) throw new UserError("The email is empty.");
      await db.transaction(async (sql) => {
        const file = await forChange(sql, workspace, id);
        const { draft, broker, tasks } = file.data;
        if (!draft) throw new UserError("This request has already been sent.");
        const token = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
        await sql.query(`insert into broker_links (token, workspace_id, case_id, questions, expires_at) values ($1,$2,$3,$4, now() + make_interval(days => $5))`, [token, workspace, id, JSON.stringify(draft.questions), LINK_DAYS]);
        await sql.query(`insert into messages (workspace_id, case_id, direction, sender, recipient, subject, body, link) values ($1,$2,'out',$3,$4,$5,$6,$7)`,
          [workspace, id, "Tarnfield Commercial Insurance", `${broker.contact}, ${broker.firm}`, draft.subject, text, `/reply/${token}`]);
        const data: CaseData = { ...file.data, draft: null, asked: [...new Set([...file.data.asked, ...draft.questions.map((q) => q.gap)])] };
        await sql.query(`update cases set data = $3, status = $4 where workspace_id = $1 and id = $2`, [workspace, id, JSON.stringify(data), file.status === "blocked" && !tasks.length ? "waiting_broker" : file.status]);
        await record(sql, workspace, id, byline(role), "Broker request approved and sent", `${text === draft.body.trim() ? "Sent as drafted" : "Edited before sending"}, to the stand-in outbox`);
      });
    },

    /** What a broker sees when they open their link. Nothing else about the case is shown. */
    async openLink(token: string) {
      const link = (await db.query<{ workspace: string; caseId: string; questions: Question[]; expired: boolean; used: boolean; insured: string; contact: string }>(
        `select l.workspace_id as workspace, l.case_id as "caseId", l.questions, l.expires_at < now() as expired, l.used_at is not null as used, c.data->>'insured' as insured, c.data->'broker'->>'contact' as contact
         from broker_links l join cases c on c.workspace_id = l.workspace_id and c.id = l.case_id where l.token = $1`, [token])).rows[0];
      return link ?? null;
    },

    /** Files the broker's reply. Returns the case to wake, or null when the decision was already made. */
    async takeReply(token: string, given: string[], files: { name: string; bytes: Uint8Array }[]): Promise<{ workspace: string; caseId: string } | null> {
      return db.transaction(async (sql) => {
        const link = (await sql.query<{ workspace: string; caseId: string; questions: Question[]; dead: boolean }>(
          `select workspace_id as workspace, case_id as "caseId", questions, (expires_at < now() or used_at is not null) as dead from broker_links where token = $1 for update`, [token])).rows[0];
        if (!link || link.dead) throw new UserError("This link has expired or has already been used.");
        const answers = link.questions.map((q, i) => ({ ...q, answer: (given[i] ?? "").trim() }));
        if (!files.length && !answers.some((a) => a.answer)) throw new UserError("Answer at least one question or attach a file.");
        const { workspace, caseId } = link;
        const file = (await sql.query<Case>(`select ${CASE} from cases where workspace_id = $1 and id = $2 for update`, [workspace, caseId])).rows[0];
        if (file.status === "working") throw new UserError("Tarnfield is updating this file right now. Please send again in a moment.");
        if (file.status !== "decided") await takeRun(sql, { workspace }, "step");
        const taken = new Set((await sql.query<Message>(`select ${MESSAGE} from messages where workspace_id = $1 and case_id = $2`, [workspace, caseId])).rows.flatMap((m) => m.attachments));
        const named = files.map((f) => { let name = f.name; for (let n = 2; taken.has(name); n++) name = f.name.replace(/(\.[a-z]+)$/i, ` (${n})$1`); taken.add(name); return { ...f, name }; });
        for (const f of named) await sql.query(`insert into files (workspace_id, case_id, name, bytes) values ($1,$2,$3,$4)`, [workspace, caseId, f.name, f.bytes]);
        const from = `${file.data.broker.contact}, ${file.data.broker.firm}`;
        await sql.query(`insert into messages (workspace_id, case_id, direction, sender, recipient, subject, body, attachments) values ($1,$2,'in',$3,$4,$5,$6,$7)`,
          [workspace, caseId, from, INBOX, `Reply: ${file.data.insured}`, answers.map((a) => `${a.question}\n${a.answer || "No answer"}`).join("\n\n"), JSON.stringify(named.map((f) => f.name))]);
        await sql.query(`update broker_links set used_at = now() where token = $1`, [token]);
        await record(sql, workspace, caseId, from, "Broker replied", [`${answers.filter((a) => a.answer).length} of ${answers.length} answered`, named.length ? `${named.length} new ${named.length === 1 ? "attachment" : "attachments"}` : ""].filter(Boolean).join(", "));
        if (file.status === "decided") {
          // A decision is never changed. The underwriter is told, and it goes in the record.
          const notices = [{ text: `${file.data.broker.firm} replied after this file was decided. The decision stands; read the reply under Emails.`, why: null, sources: [], gap: null }, ...file.data.notices];
          await sql.query(`update cases set data = $3 where workspace_id = $1 and id = $2`, [workspace, caseId, JSON.stringify({ ...file.data, notices })]);
          await record(sql, workspace, caseId, "Iris", "Reply arrived after the decision", "The decision was not changed. The underwriter has been alerted.");
          return null;
        }
        await sql.query(`update cases set data = $3, status = 'working', locked_until = null where workspace_id = $1 and id = $2`, [workspace, caseId, JSON.stringify({ ...file.data, reply: { answers, files: named.map((f) => f.name) } })]);
        return { workspace, caseId };
      });
    },

    /** An assistant answers a check or confirms a lookup. A null value means "ask the broker instead". */
    async answerTask(who: Who, id: string, role: Role, gap: string, value: string | null) {
      if (role !== "assistant") throw new UserError("An underwriting assistant answers this.");
      const { workspace } = who;
      await db.transaction(async (sql) => {
        const file = await forChange(sql, workspace, id);
        const d = file.data;
        const task = d.tasks.find((t) => t.gap === gap);
        const about = d.assessment?.gaps.find((g) => g.id === gap);
        if (!task || !about || !d.submission) throw new UserError("Someone has already settled this.");
        await takeRun(sql, who, "step");
        const name = `${about.field}${about.subject ? ` of the ${about.subject.split(",")[0].toLowerCase()}` : ""}`;
        const rest = d.tasks.filter((t) => t.gap !== gap);
        let next: CaseData;
        if (value === null) {
          next = { ...d, tasks: rest, askBroker: [...d.askBroker, gap], asked: d.asked.filter((x) => x !== gap) };
          await record(sql, workspace, id, byline(role), `${name}: ask the broker`, task.kind === "confirm" ? "The property record was not accepted" : "The document doesn't settle it");
        } else {
          const submission = settleFact(d.submission, gap, value);
          if (!submission) throw new UserError("That value doesn't fit this field. Check it and try again.");
          const shown = task.options.find((o) => o.value === value)?.label ?? value;
          next = { ...d, submission, tasks: rest, answers: { ...d.answers, [gap]: value }, settled: { ...d.settled, [gap]: `${task.kind === "confirm" ? "Confirmed" : "Checked"} by ${PEOPLE[role].name}` } };
          await record(sql, workspace, id, byline(role), `${name}: ${shown}`, task.kind === "confirm" ? `Confirmed from ${task.from}` : "Checked against the document");
        }
        await sql.query(`update cases set data = $3, status = 'working', locked_until = null where workspace_id = $1 and id = $2`, [workspace, id, JSON.stringify(next)]);
      });
    },
  };
}
export type Store = ReturnType<typeof createStore>;

import "server-only";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { logError } from "@/lib/log";

/** The small part of Postgres this app uses. PGlite runs it locally, a hosted Postgres in production. */
export type Sql = { query<T>(text: string, params?: unknown[]): Promise<{ rows: T[] }> };
export type Db = Sql & { transaction<T>(run: (sql: Sql) => Promise<T>): Promise<T> };

export const SCHEMA = `
create table if not exists workspaces (
  id uuid primary key,
  created_at timestamptz not null default now()
);
create table if not exists cases (
  workspace_id uuid not null references workspaces(id),
  id text not null,
  status text not null,
  route text not null check (route in ('underwriter','senior','cuo')),
  data jsonb not null,
  decision jsonb,
  received_at timestamptz not null,
  primary key (workspace_id, id)
);
create table if not exists messages (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  case_id text not null,
  direction text not null check (direction in ('in','out')),
  sender text not null,
  recipient text not null,
  subject text not null,
  body text not null,
  attachments jsonb not null default '[]',
  at timestamptz not null default now(),
  foreign key (workspace_id, case_id) references cases(workspace_id, id)
);
create table if not exists events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  case_id text not null,
  at timestamptz not null default now(),
  actor text not null,
  title text not null,
  detail text,
  foreign key (workspace_id, case_id) references cases(workspace_id, id)
);
create table if not exists files (
  workspace_id uuid not null,
  case_id text not null,
  name text not null,
  bytes bytea not null,
  primary key (workspace_id, case_id, name),
  foreign key (workspace_id, case_id) references cases(workspace_id, id)
);
create table if not exists live_runs (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists live_runs_at on live_runs (at);
alter table cases drop constraint if exists cases_status_check;
alter table cases add constraint cases_status_check check (status in ('working','failed','blocked','waiting_broker','ready','decided'));
alter table messages add column if not exists link text;
-- When someone in the workspace first opened the email. Empty means it is still new.
alter table messages add column if not exists read_at timestamptz;
-- Questions people ask Iris about a file. A question with no answer still counts towards the limit.
create table if not exists questions (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  case_id text not null,
  question text not null,
  answer text,
  sources jsonb not null default '[]',
  at timestamptz not null default now(),
  foreign key (workspace_id, case_id) references cases(workspace_id, id)
);
-- The table or chart, and any what-if tests, that came with the answer.
alter table questions add column if not exists view jsonb;
alter table questions add column if not exists tests jsonb not null default '[]';
create index if not exists questions_at on questions (at);
create index if not exists questions_case on questions (workspace_id, case_id, id);
-- A broker's private link. The token is random and the link expires.
create table if not exists broker_links (
  token text primary key,
  workspace_id uuid not null,
  case_id text not null,
  questions jsonb not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  foreign key (workspace_id, case_id) references cases(workspace_id, id)
);
-- Only one agent run at a time may change a case. The lock expires if a run dies.
alter table cases add column if not exists locked_until timestamptz;
-- What the rules and gap test returned, kept whole so a decision can be explained later.
alter table events add column if not exists data jsonb;
create index if not exists events_case on events (workspace_id, case_id, id);
create index if not exists messages_case on messages (workspace_id, case_id, id);

-- Limits count steps and starts apart, and by network as well as by visitor. The network
-- is a keyed hash, so an address can't be read back, and it is cleared after two days.
alter table live_runs add column if not exists kind text not null default 'start';
alter table live_runs add column if not exists network text;
alter table questions add column if not exists network text;
create index if not exists workspaces_age on workspaces (created_at);

-- The case record can only grow. The database itself refuses changes. The one exception
-- is clearing out a whole workspace that has expired.
create or replace function refuse_change() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' and current_setting('iris.clearing', true) = 'on' then return old; end if;
  raise exception 'The case record is append-only';
end $$;
create or replace trigger events_append_only before update or delete on events
  for each row execute function refuse_change();
`;

export function fromPglite(lite: PGlite): Db {
  return {
    query: (text, params) => lite.query(text, params as never[]),
    transaction: (run) => lite.transaction((tx) => run({ query: (text, params) => tx.query(text, params as never[]) })) as never,
  };
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    if (process.env.VERCEL) throw new Error("DATABASE_URL is not set");
    const { PGlite } = await import("@electric-sql/pglite");
    mkdirSync(".data", { recursive: true });
    const lite = await PGlite.create(".data/pg");
    await lite.exec(SCHEMA);
    return fromPglite(lite);
  }
  const { Pool } = await import("pg");
  // Always check the server's certificate, whatever the address asks for.
  const pool = new Pool({ connectionString: url.replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full"), max: 5 });
  // Hosted databases drop idle connections. Without this, that would stop the server.
  pool.on("error", (error) => logError("database", error));
  // Changing tables locks them, which can collide with work in progress. So the
  // schema is applied once per version, not every time a server starts.
  const version = createHash("sha256").update(SCHEMA).digest("hex");
  const applied = async () => {
    const { rows } = await pool.query(`select to_regclass('schema_version') is not null as ready`);
    return rows[0].ready && (await pool.query(`select 1 from schema_version where version = $1`, [version])).rows.length > 0;
  };
  if (!(await applied())) {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select pg_advisory_xact_lock(4747)");
      // Another server may have finished while this one waited.
      if (!(await applied())) {
        await client.query(SCHEMA);
        await client.query(`create table if not exists schema_version (version text primary key, at timestamptz not null default now())`);
        await client.query(`insert into schema_version (version) values ($1) on conflict do nothing`, [version]);
      }
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  return {
    query: (text, params) => pool.query(text, params) as never,
    async transaction(run) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const result = await run({ query: (text, params) => client.query(text, params) as never });
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

// Kept on globalThis so hot reloads in development reuse one connection.
const held = globalThis as typeof globalThis & { irisDb?: Promise<Db> };
export function db() {
  held.irisDb ??= open().catch((error) => {
    held.irisDb = undefined;
    throw error;
  });
  return held.irisDb;
}

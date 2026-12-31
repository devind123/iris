import { deflateRawSync } from "node:zlib";
import { PGlite } from "@electric-sql/pglite";
import { loadImage } from "@napi-rs/canvas";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readDocuments, renderPage } from "@/agents/documents";
import { settleFact } from "@/agents/settle";
import { unpacksWithin } from "@/agents/unzip";
import { isRole } from "@/lib/people";
import { fromPglite, SCHEMA, type Db } from "@/server/db";
import { logError } from "@/lib/log";
import { sampleFile } from "@/server/samples";
import { createStore, KEEP_DAYS, LIVE_LIMITS, STEP_LIMITS, type Store } from "@/server/store";

let db: Db, store: Store, ws: string;
const DELMAR = "delmar-print-works", BENNING = "benning-hotels";
beforeAll(async () => {
  const lite = await PGlite.create();
  await lite.exec(SCHEMA);
  db = fromPglite(lite);
  store = createStore(db);
});
beforeEach(async () => {
  ws = crypto.randomUUID();
  await db.query("delete from live_runs");
  await store.ensureWorkspace(ws);
});
const runs = async () => (await db.query<{ n: number }>("select count(*)::int as n from live_runs")).rows[0].n;

describe("the shared AI allowance", () => {
  it("only restarts a run that failed or died, and counts it", async () => {
    await expect(store.restart({ workspace: ws }, DELMAR)).rejects.toThrow("doesn't need");
    await expect(store.restart({ workspace: crypto.randomUUID() }, DELMAR)).rejects.toThrow("no longer exists");
    await store.claim(ws, DELMAR);
    await expect(store.restart({ workspace: ws }, DELMAR)).rejects.toThrow("doesn't need"); // still running
    expect(await runs()).toBe(0);
    await store.fail(ws, DELMAR);
    await store.restart({ workspace: ws }, DELMAR);
    expect(await runs()).toBe(1);
    expect(await store.claim(ws, DELMAR)).not.toBeNull();
  });
  it("limits a network however many cookies it uses, and leaves the rest for others", async () => {
    let opened = 0;
    await expect((async () => {
      for (;;) {
        const workspace = crypto.randomUUID();
        await store.ensureWorkspace(workspace);
        for (let i = 0; i < LIVE_LIMITS.perVisitor; i++) { await store.openLive({ workspace, network: "one" }, { sampleId: DELMAR }); opened++; }
      }
    })()).rejects.toThrow("allowance is used up");
    expect(opened).toBe(LIVE_LIMITS.perNetwork);
    expect(await store.liveRunsLeft({ workspace: ws, network: "one" })).toBe(0);
    expect(await store.sharedRuns()).toEqual({ left: LIVE_LIMITS.perDay - LIVE_LIMITS.perNetwork, of: LIVE_LIMITS.perDay });
    expect(await store.liveRunsLeft({ workspace: ws, network: "two" })).toBe(LIVE_LIMITS.perVisitor);
  });
  it("counts the steps after a person's answer apart from live runs", async () => {
    const gap = (await store.getCase(ws, BENNING))!.data.tasks[0].gap;
    await db.query(`insert into live_runs (workspace_id, kind) select $1, 'step' from generate_series(1, $2::int)`, [ws, STEP_LIMITS.perVisitor]);
    await expect(store.answerTask({ workspace: ws }, BENNING, "assistant", gap, "1988")).rejects.toThrow("allowance");
    expect((await store.getCase(ws, BENNING))!.data.tasks).not.toHaveLength(0); // nothing was half done
    expect(await store.liveRunsLeft({ workspace: ws })).toBe(LIVE_LIMITS.perVisitor);
  });
});

describe("keeping and deleting data", () => {
  it("deletes an expired workspace whole, and nobody else's", async () => {
    const old = crypto.randomUUID();
    await store.ensureWorkspace(old);
    const id = await store.openLive({ workspace: old }, { mail: { from: "A", address: "a@b.example", subject: "S", body: "B", attachments: ["a.pdf"] }, files: [{ name: "a.pdf", bytes: new Uint8Array([1]) }] });
    await store.startQuestion({ workspace: old }, id, "Why?");
    await db.query(`update workspaces set created_at = now() - make_interval(days => $2) where id = $1`, [old, KEEP_DAYS + 1]);
    expect(await store.clearExpired()).toBe(1);
    for (const table of ["cases", "events", "messages", "files", "questions"]) expect((await db.query(`select 1 from ${table} where workspace_id = $1`, [old])).rows, table).toHaveLength(0);
    expect(await store.listCases(ws)).toHaveLength(9);
  });
  it("still refuses to change or delete a record the rest of the time", async () => {
    await expect(db.query(`delete from events where workspace_id = $1`, [ws])).rejects.toThrow("append-only");
    await expect(db.query(`update events set title = 'x' where workspace_id = $1`, [ws])).rejects.toThrow("append-only");
  });
  it("keeps what a model said out of the logs", () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("run", new Error("No model answered", { cause: Object.assign(new Error("Could not parse"), { text: "Policyholder: Jane Private", statusCode: 200 }) }));
    expect(said.mock.calls).toEqual([["[run] Error: No model answered, caused by Error: Could not parse (200)"]]);
    said.mockRestore();
  });
});

describe("files from strangers", () => {
  /** A zip with one part of this many zeros, which can lie about its size. */
  const zipOf = (size: number, claims = size) => {
    const data = deflateRawSync(new Uint8Array(size)), name = Buffer.from("xl/worksheets/sheet1.xml");
    const local = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(claims, 22); local.writeUInt16LE(name.length, 26);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(claims, 24); entry.writeUInt16LE(name.length, 28);
    end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(entry.length + name.length, 12); end.writeUInt32LE(local.length + name.length + data.length, 16);
    return new Uint8Array(Buffer.concat([local, name, data, entry, name, end]));
  };
  it("won't open a small spreadsheet that unpacks to a huge one, whatever size it claims", async () => {
    const bomb = zipOf(64 * 1024 * 1024);
    expect(bomb.length).toBeLessThan(200_000);
    expect((await readDocuments([{ name: "bomb.xlsx", bytes: bomb }]))[0]).toMatchObject({ kind: "unreadable", reason: expect.stringContaining("too large") });
    expect(unpacksWithin(zipOf(64 * 1024 * 1024, 10), 30 * 1024 * 1024)).toBe(false);
    expect(unpacksWithin(zipOf(1000), 1000)).toBe(true);
    expect(unpacksWithin(new Uint8Array([1, 2, 3]), 100)).toBe(false);
    expect(unpacksWithin(sampleFile(DELMAR, "Schedule of locations.xlsx"), 30 * 1024 * 1024)).toBe(true);
  });
  it("draws an enormous page at a safe size", async () => {
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 14400 7200]>>endobj\ntrailer<</Root 1 0 R>>");
    const image = await loadImage(Buffer.from(await renderPage(pdf, 1)));
    expect([image.width, image.height]).toEqual([2500, 1250]);
  });
});

it("treats the built-in names of objects as unknown roles and fields", async () => {
  expect(["constructor", "toString", "__proto__", "boss"].some(isRole)).toBe(false);
  const s = (await store.getCase(ws, DELMAR))!.data.submission!;
  const b = s.buildings[0].id;
  for (const field of ["constructor", "__proto__", `buildings.${b}.toString`, `buildings.${b}.paid`]) expect(settleFact(s, field, "5"), field).toBeNull();
});

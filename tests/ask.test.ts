import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { material, problemWith, tidy } from "@/agents/ask";
import { fromPglite, SCHEMA, type Db } from "@/server/db";
import { sampleFile, sampleMail } from "@/server/samples";
import { ASK_LIMITS, createStore, type Store } from "@/server/store";
import { suggestions } from "@/lib/suggestions";
import { assigneeOf } from "@/lib/work";

let db: Db, store: Store;
const ws = crypto.randomUUID();
const ORRIN = "orrin-cold-storage";
beforeAll(async () => {
  const lite = await PGlite.create();
  await lite.exec(SCHEMA);
  db = fromPglite(lite);
  store = createStore(db);
  await store.ensureWorkspace(ws);
});
const about = async (id: string) => {
  const file = (await store.getCase(ws, id))!;
  const files = sampleMail(id).attachments.map((name) => ({ name, bytes: sampleFile(id, name) }));
  return material(file, files, await store.listThread(ws, id), await store.listEvents(ws, id));
};

describe("what Ask Iris may say", () => {
  it("gives every line of the documents an id that points at a real place", async () => {
    const m = await about(ORRIN);
    const id = m.text.match(/\[(D\d+\.\d+)\] .*June 8, 2022/)?.[1];
    expect(id).toBeDefined();
    expect(m.places.get(id!)).toMatchObject({ ref: { doc: "claims-history", key: expect.stringMatching(/^1:\d/) } });
  });
  it("refuses an answer with no real source, or a figure the file doesn't hold", async () => {
    const m = await about(ORRIN);
    const good = { found: true, answer: "They had 5 claims, with $315,700 paid.", sources: ["rules"] };
    expect(problemWith(good, m, "Claims?")).toBeNull();
    expect(problemWith({ ...good, sources: ["D99.1"] }, m, "Claims?")).toMatch(/source/);
    expect(problemWith({ ...good, answer: "They had $415,700 paid." }, m, "Claims?")).toMatch(/415700/);
    expect(problemWith({ found: false, answer: "The file doesn't say.", sources: [] }, m, "Owner?")).toBeNull();
  });
  it("passes on an unsettled value as unsettled, with who has the file", async () => {
    const { text } = await about("marlow-textiles");
    expect(text).toMatch(/Total insured value: NOT SETTLED\. Could be \$9\.6M or \$19\.6M/);
    expect(text).not.toContain("$9,600,000");
    expect(text).toContain("Assigned to Rosa Lind, Underwriting assistant. On hold");
  });
  it("never shows ids", () => expect(tidy("The roof is from 2017 [D2.5, F3]. **Fine** (rules).")).toBe("The roof is from 2017. Fine."));
  it("reads every sample without failing, scans included", async () => {
    for (const c of await store.listCases(ws)) { expect((await about(c.id)).places.size).toBeGreaterThan(5); expect(suggestions(c)).toHaveLength(3); }
  });
});

describe("questions and unread emails in the store", () => {
  it("keeps answered questions with their case and stops at the daily limit", async () => {
    const other = crypto.randomUUID();
    await store.ensureWorkspace(other);
    const id = await store.startQuestion(other, ORRIN, "Why?");
    expect(await store.listQuestions(other, ORRIN)).toHaveLength(0);
    await store.answerQuestion(other, id, "Because.", [{ tab: "brief", label: "Rules" }]);
    expect(await store.listQuestions(other, ORRIN)).toEqual([{ id, question: "Why?", answer: "Because.", sources: [{ tab: "brief", label: "Rules" }] }]);
    expect(await store.listQuestions(ws, ORRIN)).toHaveLength(0);
    for (let i = 1; i < ASK_LIMITS.perVisitor; i++) await store.startQuestion(other, ORRIN, "Again?");
    await expect(store.startQuestion(other, ORRIN, "One more?")).rejects.toThrow(/questions/);
  });
  it("marks one email as read, and only in its own workspace", async () => {
    const other = crypto.randomUUID();
    await store.ensureWorkspace(other);
    const before = await store.countNew(other);
    const fresh = (await store.listInbox(other)).find((m) => !m.read)!;
    await store.markRead(ws, { message: fresh.id });
    expect(await store.countNew(other)).toBe(before);
    await store.markRead(other, { message: fresh.id });
    expect(await store.countNew(other)).toBe(before - 1);
  });
  it("assigns a file to the person who has to act, and to nobody while it is being read", async () => {
    const of = async (id: string) => assigneeOf((await store.getCase(ws, id))!)?.name;
    expect([await of("delmar-print-works"), await of("harrow-coffee-houses"), await of("tolland-furniture")]).toEqual(["Theo Marsh", "Imani Cole", "Rosa Lind"]);
    expect(assigneeOf({ ...(await store.getCase(ws, ORRIN))!, status: "working" })).toBeNull();
  });
});

import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { assess } from "@/engine/assess";
import { referTo, routeFor } from "@/lib/authority";
import { fromPglite, SCHEMA, type Db } from "@/server/db";
import { recordedRuns, sampleFile, sampleMail } from "@/server/samples";
import { createStore, LIVE_LIMITS, type Store } from "@/server/store";
import { SAMPLES } from "../samples/definitions";

let db: Db, store: Store, ws: string;
beforeAll(async () => {
  const lite = await PGlite.create();
  await lite.exec(SCHEMA);
  await lite.exec(SCHEMA); // creating it twice must be harmless
  db = fromPglite(lite);
  store = createStore(db);
});
beforeEach(async () => {
  ws = crypto.randomUUID();
  await store.ensureWorkspace(ws);
});
const DELMAR = "delmar-print-works", TOLLAND = "tolland-furniture", KESSLER = "kessler-machine-shop", BENNING = "benning-hotels";

describe("authority", () => {
  it("routes by insured value, including the exact limits", () => {
    expect([10_000_000, 10_000_001, 50_000_000, 50_000_001].map(routeFor)).toEqual(["underwriter", "senior", "senior", "cuo"]);
  });
  it("refers upwards", () => {
    expect([referTo("underwriter", 4_000_000), referTo("senior", 30_000_000), referTo("cuo", 90_000_000)]).toEqual(["senior", "cuo", null]);
  });
});

describe("speed", () => {
  it("tests a schedule of 500 buildings with two unknowns each without holding up the server", () => {
    const [first] = recordedRuns().find((r) => r.id === DELMAR)!.data.submission!.buildings;
    const s = { ...recordedRuns().find((r) => r.id === DELMAR)!.data.submission!, buildings: Array.from({ length: 500 }, (_, i) => ({ ...first, id: `b${i}`, value: 300_000, built: { unknown: "missing" as const }, roofYear: { unknown: "missing" as const } })) };
    const began = performance.now();
    expect(assess(s).recommendation).toBeNull();
    expect(performance.now() - began).toBeLessThan(2000);
  });
});

describe("recorded runs", () => {
  it("covers every sample, with the outcome the answer key expects", () => {
    const runs = new Map(recordedRuns().map((r) => [r.id, r]));
    for (const s of SAMPLES) {
      const r = runs.get(s.id);
      expect(r, s.insured).toBeDefined();
      const rec = r!.data.assessment!.recommendation;
      if (["blocked", "check"].includes(s.expect.outcome)) expect(rec, s.insured).toBeNull();
      else expect(rec, s.insured).toMatchObject({ action: s.expect.outcome, route: s.expect.route });
    }
  });
  it.each(recordedRuns())("$id: every source points at a real place", ({ data }) => {
    for (const ref of [...data.facts, ...data.entry, ...data.tasks].flatMap((x) => (x.source ? [x.source] : []))) {
      const doc = data.documents.find((d) => d.id === ref.doc);
      expect(doc, ref.where).toBeDefined();
      if (doc?.kind !== "sheet") continue;
      const [row, column] = ref.key.split(".");
      expect(doc.rows.some((r) => r.key === row) && doc.columns.includes(column), ref.where).toBe(true);
    }
  });
});

describe("store", () => {
  it("seeds once, even when called at the same time", async () => {
    const id = crypto.randomUUID();
    await Promise.all([store.ensureWorkspace(id), store.ensureWorkspace(id)]);
    expect(await store.listCases(id)).toHaveLength(SAMPLES.length);
  });
  it("records a decision once, saves the policy entry, and leaves other workspaces alone", async () => {
    const other = crypto.randomUUID();
    await store.ensureWorkspace(other);
    await store.decide(ws, DELMAR, "underwriter", "quote", "Clean file");
    expect((await store.getCase(ws, DELMAR))?.decision).toMatchObject({ action: "quote", by: "Theo Marsh" });
    expect((await store.listEvents(ws, DELMAR)).slice(-2)).toMatchObject([{ title: "Decision: Quote", detail: "Clean file" }, { title: "Policy entry saved" }]);
    await expect(store.decide(ws, DELMAR, "underwriter", "decline", "Again")).rejects.toThrow("already been decided");
    expect((await store.getCase(other, DELMAR))?.status).toBe("ready");
  });
  it("notes when a decision differs from the recommendation", async () => {
    await store.decide(ws, DELMAR, "underwriter", "decline", "Known issue");
    expect((await store.listEvents(ws, DELMAR)).at(-2)?.detail).toContain("Recommendation was quote");
  });
  it("refuses decisions without a reason, without authority, or on a held file", async () => {
    await expect(store.decide(ws, DELMAR, "underwriter", "quote", "  ")).rejects.toThrow("reason");
    await expect(store.decide(ws, DELMAR, "assistant", "decline", "No")).rejects.toThrow("Only underwriters");
    await expect(store.decide(ws, DELMAR, "senior", "quote", "Mine")).rejects.toThrow("with the underwriter");
    await expect(store.decide(ws, TOLLAND, "underwriter", "quote", "Go")).rejects.toThrow("waiting for a detail");
  });
  it("moves a referral to the next person, who then decides", async () => {
    await store.decide(ws, DELMAR, "underwriter", "refer", "Second opinion");
    expect((await store.getCase(ws, DELMAR))!.data.referredTo).toBe("senior"); // so later facts can't undo it
    await expect(store.decide(ws, DELMAR, "underwriter", "quote", "Back")).rejects.toThrow("senior underwriter");
    await store.decide(ws, DELMAR, "senior", "quote", "Agreed");
    expect((await store.getCase(ws, DELMAR))?.status).toBe("decided");
  });
  it("sends a request once, and only a holding one makes the file wait", async () => {
    await store.sendRequest(ws, TOLLAND, "assistant", "Roof year?");
    await expect(store.sendRequest(ws, TOLLAND, "assistant", "Roof year?")).rejects.toThrow("already been sent");
    expect(await store.getCase(ws, TOLLAND)).toMatchObject({ status: "waiting_broker", data: { draft: null } });
    await store.sendRequest(ws, KESSLER, "assistant", "Shed year?");
    expect((await store.getCase(ws, KESSLER))?.status).toBe("ready");
  });
  it("lets an assistant confirm a lookup, once, with a value that makes sense", async () => {
    const gap = (await store.getCase(ws, BENNING))!.data.tasks[0].gap;
    await expect(store.answerTask({ workspace: ws }, BENNING, "underwriter", gap, "1988")).rejects.toThrow("assistant answers");
    for (const bad of ["soon", "2099"]) await expect(store.answerTask({ workspace: ws }, BENNING, "assistant", gap, bad)).rejects.toThrow("doesn't fit");
    await store.answerTask({ workspace: ws }, BENNING, "assistant", gap, "1988");
    const file = (await store.getCase(ws, BENNING))!;
    expect(file).toMatchObject({ status: "working", data: { tasks: [] } });
    expect(file.data.submission!.buildings[0].built).toBe(1988);
    await expect(store.answerTask({ workspace: ws }, BENNING, "assistant", gap, "1990")).rejects.toThrow("still working");
  });
  describe("the broker's link", () => {
    const send = async () => {
      await store.sendRequest(ws, TOLLAND, "assistant", "Roof year?");
      return (await store.listThread(ws, TOLLAND)).at(-1)!.link!.replace("/reply/", "");
    };
    it("shows only the questions, works once, and wakes the case", async () => {
      const token = await send();
      const link = (await store.openLink(token))!;
      expect(link).toMatchObject({ insured: "Tolland Furniture", expired: false, used: false, questions: [{ gap: expect.stringContaining("roofYear") }] });
      await expect(store.takeReply(token, [" "], [])).rejects.toThrow("at least one");
      expect(await store.takeReply(token, ["2014"], [{ name: "Covering note.pdf", bytes: new Uint8Array([1]) }])).toEqual({ workspace: ws, caseId: TOLLAND });
      const file = (await store.getCase(ws, TOLLAND))!;
      expect(file).toMatchObject({ status: "working", data: { reply: { answers: [{ answer: "2014" }], files: ["Covering note (2).pdf"] } } });
      expect([...(await store.getFile(ws, file, "Covering note (2).pdf"))!]).toEqual([1]);
      await expect(store.takeReply(token, ["2015"], [])).rejects.toThrow("already been used");
    });
    it("stops working when it expires, and can't be guessed", async () => {
      const token = await send();
      await db.query(`update broker_links set expires_at = now() - interval '1 minute' where token = $1`, [token]);
      await expect(store.takeReply(token, ["2014"], [])).rejects.toThrow("expired");
      expect(await store.openLink("nope")).toBeNull();
      expect(token.length).toBeGreaterThanOrEqual(32);
    });
    it("never changes a decision that was already made", async () => {
      await store.sendRequest(ws, KESSLER, "assistant", "Shed year?");
      const token = (await store.listThread(ws, KESSLER)).at(-1)!.link!.replace("/reply/", "");
      await store.decide(ws, KESSLER, "underwriter", "quote", "Fine");
      expect(await store.takeReply(token, ["1948"], [])).toBeNull();
      const file = (await store.getCase(ws, KESSLER))!;
      expect(file).toMatchObject({ status: "decided", decision: { action: "quote" } });
      expect(file.data.notices[0].text).toContain("after this file was decided");
    });
  });
  it("lets only one run work on a case", async () => {
    const id = await store.openLive({ workspace: ws }, { sampleId: DELMAR });
    const claims = await Promise.all([store.claim(ws, id), store.claim(ws, id)]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(await store.isRunning(ws, id)).toBe(true);
    await store.fail(ws, id);
    expect((await store.getCase(ws, id))?.status).toBe("failed");
    expect(await store.claim(ws, id)).not.toBeNull();
  });
  it("limits live runs for each visitor", async () => {
    expect(await store.liveRunsLeft({ workspace: ws })).toBe(LIVE_LIMITS.perVisitor);
    await store.openLive({ workspace: ws }, { sampleId: DELMAR });
    expect(await store.liveRunsLeft({ workspace: ws })).toBe(LIVE_LIMITS.perVisitor - 1);
    for (let i = 1; i < LIVE_LIMITS.perVisitor; i++) await store.openLive({ workspace: ws }, { sampleId: DELMAR });
    expect(await store.liveRunsLeft({ workspace: ws })).toBe(0);
    await expect(store.openLive({ workspace: ws }, { sampleId: DELMAR })).rejects.toThrow("today's");
  });
  it("gives files only to the workspace that owns them, and only the attached ones", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const id = await store.openLive({ workspace: ws }, { mail: { ...sampleMail(DELMAR), attachments: ["a.pdf"] }, files: [{ name: "a.pdf", bytes }] });
    const file = (await store.getCase(ws, id))!;
    expect([...(await store.getFile(ws, file, "a.pdf"))!]).toEqual([1, 2, 3]);
    expect(await store.getCase(crypto.randomUUID(), id)).toBeNull();
    const sample = (await store.getCase(ws, DELMAR))!;
    expect(await store.getFile(ws, sample, "../../../package.json")).toBeNull();
    expect((await store.getFile(ws, sample, "Application form.pdf"))!.length).toBe(sampleFile(DELMAR, "Application form.pdf").length);
  });
  it("never lets the case record be edited or deleted", async () => {
    await expect(db.query(`update events set title = 'x' where workspace_id = $1`, [ws])).rejects.toThrow("append-only");
    await expect(db.query(`delete from events where workspace_id = $1`, [ws])).rejects.toThrow("append-only");
  });
});

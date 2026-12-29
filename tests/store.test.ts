import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { referTo, routeFor } from "@/lib/authority";
import { fromPglite, SCHEMA, type Db } from "@/server/db";
import { SAMPLES } from "@/server/seed";
import { createStore, type Store } from "@/server/store";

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

describe("authority", () => {
  it("routes by insured value, including the exact limits", () => {
    expect([10_000_000, 10_000_001, 50_000_000, 50_000_001].map(routeFor)).toEqual(["underwriter", "senior", "senior", "cuo"]);
  });
  it("refers upwards", () => {
    expect(referTo("underwriter", 4_000_000)).toBe("senior");
    expect(referTo("senior", 30_000_000)).toBe("cuo");
    expect(referTo("cuo", 90_000_000)).toBeNull();
  });
});

describe("samples", () => {
  it.each(SAMPLES)("$id: every source points at a real value, and totals add up", ({ data }) => {
    const refs = [...data.facts, ...data.entry].flatMap((x) => (x.source ? [x.source] : []));
    for (const ref of refs) {
      const doc = data.documents.find((d) => d.id === ref.doc);
      expect(doc, ref.where).toBeDefined();
      if (doc?.kind === "sheet") {
        const [row, column] = ref.key.split(".");
        expect(doc.rows.find((r) => r.key === row)?.cells[Number(column)], ref.where).toBeDefined();
      } else if (doc?.kind === "form") {
        expect(doc.sections.some((s) => s.rows.some((r) => r.key === ref.key)), ref.where).toBe(true);
      }
    }
    const sheet = data.documents.find((d) => d.id === "schedule");
    expect(sheet?.kind === "sheet" && sheet.rows.at(-1)?.cells[2]).toBe(`$${data.tiv.toLocaleString("en-US")}`);
  });
});

describe("store", () => {
  it("seeds once, even when called at the same time", async () => {
    const id = crypto.randomUUID();
    await Promise.all([store.ensureWorkspace(id), store.ensureWorkspace(id)]);
    expect(await store.listCases(id)).toHaveLength(SAMPLES.length);
  });

  it("works out every sample's result with the real engine", async () => {
    const files = Object.fromEntries((await store.listCases(ws)).map((c) => [c.id, c]));
    expect(files["delmar-print-works"]).toMatchObject({ status: "ready", data: { assessment: { gaps: [], recommendation: { action: "quote", route: "underwriter" } } } });
    expect(files["kessler-machine-shop"]).toMatchObject({ status: "ready", data: { assessment: { gaps: [{ field: "Build year", result: "non_blocking" }, { field: "Rewiring", result: "not_needed" }] } } });
    expect(files["tolland-furniture"]).toMatchObject({ status: "blocked", data: { assessment: { recommendation: null, gaps: [{ field: "Roof year", result: "blocking" }] } } });
    for (const c of Object.values(files)) expect(c.data.submission.buildings.reduce((n, b) => n + (b.value as number), 0)).toBe(c.data.tiv);
  });

  it("keeps the full test result in the record", async () => {
    const { rows } = await db.query<{ data: { assessment: { rulesVersion: string } } }>(
      `select data from events where workspace_id = $1 and case_id = 'tolland-furniture' and actor = 'Rules and gap test'`, [ws]);
    expect(rows[0].data.assessment.rulesVersion).toBe("1");
  });

  it("records a decision, once, without touching other workspaces", async () => {
    const other = crypto.randomUUID();
    await store.ensureWorkspace(other);
    await store.decide(ws, "delmar-print-works", "underwriter", "quote", "Clean file");
    expect((await store.getCase(ws, "delmar-print-works"))?.decision).toMatchObject({ action: "quote", by: "Theo Marsh" });
    expect((await store.listEvents(ws, "delmar-print-works")).at(-1)).toMatchObject({ title: "Decision: Quote", detail: "Clean file" });
    await expect(store.decide(ws, "delmar-print-works", "underwriter", "decline", "Again")).rejects.toThrow("already been decided");
    expect((await store.getCase(other, "delmar-print-works"))?.status).toBe("ready");
  });

  it("notes when a decision differs from the recommendation", async () => {
    await store.decide(ws, "delmar-print-works", "underwriter", "decline", "Known issue");
    expect((await store.listEvents(ws, "delmar-print-works")).at(-1)?.detail).toContain("Recommendation was quote");
  });

  it("refuses decisions without a reason, without authority, or on a blocked file", async () => {
    await expect(store.decide(ws, "delmar-print-works", "underwriter", "quote", "  ")).rejects.toThrow("reason");
    await expect(store.decide(ws, "delmar-print-works", "assistant", "decline", "No")).rejects.toThrow("Only underwriters");
    await expect(store.decide(ws, "delmar-print-works", "senior", "quote", "Mine")).rejects.toThrow("with the underwriter");
    await expect(store.decide(ws, "tolland-furniture", "underwriter", "quote", "Go")).rejects.toThrow("waiting for a detail");
  });

  it("moves a referral to the next person, who then decides", async () => {
    await store.decide(ws, "delmar-print-works", "underwriter", "refer", "Second opinion");
    expect(await store.getCase(ws, "delmar-print-works")).toMatchObject({ route: "senior", status: "ready" });
    await expect(store.decide(ws, "delmar-print-works", "underwriter", "quote", "Back")).rejects.toThrow("senior underwriter");
    await store.decide(ws, "delmar-print-works", "senior", "quote", "Agreed");
    expect((await store.getCase(ws, "delmar-print-works"))?.status).toBe("decided");
  });

  it("sends a request once, and only a blocking one holds the file", async () => {
    await store.sendRequest(ws, "tolland-furniture", "assistant", "Roof year?");
    await expect(store.sendRequest(ws, "tolland-furniture", "assistant", "Roof year?")).rejects.toThrow("already been sent");
    expect((await store.getCase(ws, "tolland-furniture"))?.status).toBe("waiting_broker");
    await store.sendRequest(ws, "kessler-machine-shop", "assistant", "Shed year?");
    expect((await store.getCase(ws, "kessler-machine-shop"))?.status).toBe("ready");
    expect((await store.listThread(ws, "tolland-furniture")).map((m) => m.direction)).toEqual(["in", "out"]);
  });

  it("never lets the case record be edited or deleted", async () => {
    await expect(db.query(`update events set title = 'x' where workspace_id = $1`, [ws])).rejects.toThrow("append-only");
    await expect(db.query(`delete from events where workspace_id = $1`, [ws])).rejects.toThrow("append-only");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { finished, runCase, type Host } from "@/agents/case-agent";
import { settleFact } from "@/agents/settle";
import { assess } from "@/engine/assess";
import { MISSING, type Building, type Submission } from "@/engine/submission";
import type { CaseData, CaseStatus } from "@/lib/types";
import { emptyCase } from "@/server/samples";

/* The model is replaced, so we can see what happens when it chooses badly,
   writes nonsense or doesn't answer at all. */
const model = vi.hoisted(() => ({ choose: vi.fn(), ask: vi.fn(), Busy: class extends Error {} }));
vi.mock("@/agents/models", () => ({ choose: model.choose, ask: model.ask, ModelsUnavailable: model.Busy, PRIMARY: "a", SECOND: "b" }));
beforeEach(() => { model.choose.mockReset(); model.ask.mockReset(); });

const b = (over: Partial<Building> = {}): Building => ({ id: "b1", name: "Hotel", state: "WI", value: 7_000_000, built: 1990, roofYear: 2015, area: 20_000, warehouse: false, sprinklers: true, rewired: MISSING, ...over });
const start = (building: Partial<Building> = {}, over: Partial<Submission> = {}): CaseData => {
  const submission: Submission = { received: "2026-12-29", startDate: "2027-03-01", insured: "Test Co", industry: "accepted", revenue: 5_000_000, payroll: 1_000_000, claims: [], buildings: [b(building)], ...over };
  const mail = { from: "Ellis Warde, Carrow", address: "e@x.example", subject: "New submission: Test Co", body: "", attachments: [] };
  return { ...emptyCase(mail, null), insured: "Test Co", business: "Hotel", submission, assessment: assess(submission), addresses: { b1: "233 Lakeview Terrace, Madison, WI" } };
};
const run = async (d: CaseData) => {
  const log: string[] = [];
  let status = "" as CaseStatus;
  const host: Host = { email: { from: "", subject: "New submission: Test Co", body: "" }, received: "2026-12-29", files: async () => [], trace: [], log: async (actor, title, detail) => { log.push(`${actor}: ${title}. ${detail ?? ""}`); }, save: async (_, s) => { status = s; } };
  return { data: await runCase(d, "person", host), log, status: () => status };
};
const pick = (tool: string, input = {}) => ({ tool, input: { reason: "Because", ...input } });
const busy = () => { model.choose.mockRejectedValue(new model.Busy()); model.ask.mockRejectedValue(new model.Busy()); };

describe("when the models don't answer, the job still gets done", () => {
  beforeEach(busy);
  it("hands over a complete file", async () => {
    const r = await run(start());
    expect(r.status()).toBe("ready");
    expect(r.data.handedOver).toBe(true);
    expect(r.data.facts.length).toBeGreaterThanOrEqual(3);
  });
  it("looks the property up and asks a person to confirm", async () => {
    const r = await run(start({ built: MISSING }));
    expect(r.data.tasks).toMatchObject([{ kind: "confirm", options: [{ value: "1988" }] }]);
    expect(r.data.draft).toBeNull();
    expect(r.data.submission!.buildings[0].built).toEqual(MISSING);
  });
  it("writes to the broker when there is no record", async () => {
    const r = await run({ ...start({ built: 1970, roofYear: MISSING }), addresses: { b1: "1 Nowhere, WI" } });
    expect(r.status()).toBe("blocked");
    expect(r.data.draft?.body).toContain("roof of the hotel last replaced");
    expect(r.data.draft?.body).toContain("Hello Ellis");
  });
  it("asks a person, not the broker, about an unclear scan", async () => {
    const r = await run(start({ value: { unknown: "uncertain", readings: [9_600_000, 19_600_000], evidence: "Scan" } }));
    expect(r.data.tasks).toMatchObject([{ kind: "check", options: [{ label: "$9,600,000" }, { label: "$19,600,000" }] }]);
    expect(r.data.draft).toBeNull();
  });
  it("moves a file on and asks about a harmless gap in one go", async () => {
    const r = await run(start({}, { payroll: MISSING }));
    expect(r.status()).toBe("ready");
    expect(r.data.draft?.body).toContain("nothing is on hold");
  });
});

describe("when the agent chooses badly, code refuses", () => {
  it("can't hand over a held file, or write to the broker before looking", async () => {
    model.ask.mockRejectedValue(new model.Busy());
    model.choose.mockResolvedValueOnce(pick("hand_to_underwriter")).mockResolvedValueOnce(pick("write_to_broker")).mockResolvedValue(pick("look_up_property", { building: "b1" }));
    const r = await run(start({ built: MISSING }));
    expect(r.log.filter((l) => l.includes("Step refused"))).toHaveLength(2);
    expect(r.data).toMatchObject({ handedOver: false, draft: null, tasks: [{ kind: "confirm" }] });
  });
  it("stops an agent that repeats itself, and still finishes the file", async () => {
    model.ask.mockRejectedValue(new model.Busy());
    model.choose.mockResolvedValue(pick("ask_for_check", { gap: "nonsense", question: "?" }));
    const r = await run(start());
    expect(model.choose).toHaveBeenCalledTimes(2);
    expect(r.status()).toBe("ready");
    expect(finished(r.data)).toBe(true);
  });
  it("has no tool to quote, decline or refer", async () => {
    model.ask.mockRejectedValue(new model.Busy());
    model.choose.mockResolvedValue(pick("hand_to_underwriter"));
    await run(start());
    expect(Object.keys(model.choose.mock.calls[0][0].tools).sort()).toEqual(["ask_for_check", "hand_to_underwriter", "look_up_property", "write_to_broker"]);
  });
});

describe("the brief", () => {
  const brief = async (summary: string) => {
    model.choose.mockResolvedValue(pick("hand_to_underwriter"));
    model.ask.mockResolvedValue({ summary, facts: ["claims", "roof", "business"] });
    return (await run(start())).data;
  };
  it("is kept when its figures are in the file", async () => expect(await brief("A hotel worth $7,000,000.")).toMatchObject({ summary: "A hotel worth $7,000,000.", facts: [{ id: "claims" }, { id: "roof" }, { id: "business" }] }));
  it("is thrown away when it invents a figure", async () => expect((await brief("A hotel with 84 rooms.")).summary).toBeNull());
});

describe("after a person answers", () => {
  it("one confirmed fact can settle several gaps and free the file", async () => {
    busy();
    const held = (await run(start({ built: MISSING }))).data;
    expect(held.assessment!.gaps.filter((g) => g.result === "blocking").map((g) => g.field)).toEqual(["Build year", "Rewiring"]);
    const r = await run({ ...held, tasks: [], submission: settleFact(held.submission!, "buildings.b1.built", "1988") });
    expect(r.status()).toBe("ready");
    expect(r.data.assessment!.recommendation?.action).toBe("quote");
  });
  it("asks the broker when the person says the record is wrong", async () => {
    busy();
    const held = (await run(start({ built: MISSING }))).data;
    const r = await run({ ...held, tasks: [], askBroker: ["buildings.b1.built"] });
    expect(r.data.tasks).toEqual([]);
    expect(r.data.draft?.gaps).toEqual(["buildings.b1.built", "buildings.b1.rewired"]);
  });
  it("rejects values that make no sense", () => {
    const s = start().submission!;
    expect([settleFact(s, "buildings.b1.built", "2090"), settleFact(s, "buildings.zz.built", "1990"), settleFact(s, "buildings.b1.value", "lots"), settleFact(s, "received", "2020-01-01")]).toEqual([null, null, null, null]);
  });
});

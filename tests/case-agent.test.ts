import { beforeEach, describe, expect, it, vi } from "vitest";
import { carryOver, finished, runCase, type Host } from "@/agents/case-agent";
import { repeatedCause, understandReply } from "@/agents/helpers";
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
  let route = "";
  const host: Host = { email: { from: "", subject: "New submission: Test Co", body: "" }, received: "2026-12-29", files: async () => [], trace: [], log: async (actor, title, detail) => { log.push(`${actor}: ${title}. ${detail ?? ""}`); }, save: async (_, s, r) => { status = s; route = r; } };
  return { data: await runCase(d, "person", host), log, status: () => status, route: () => route };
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
    expect(r.data.draft?.questions.map((q) => q.gap)).toEqual(["buildings.b1.built", "buildings.b1.rewired"]);
  });
  it("rejects values that make no sense", () => {
    const s = start().submission!;
    expect([settleFact(s, "buildings.b1.built", "2090"), settleFact(s, "buildings.zz.built", "1990"), settleFact(s, "buildings.b1.value", "lots"), settleFact(s, "received", "2020-01-01")]).toEqual([null, null, null, null]);
  });
});

describe("when the broker replies", () => {
  const ROOF = "buildings.b1.roofYear";
  const waiting = async (over: Partial<Building> = {}) => {
    busy();
    const d = (await run({ ...start({ built: 1979, rewired: true, roofYear: MISSING, ...over }), addresses: {} })).data;
    expect(d.draft?.questions).toHaveLength(1);
    model.ask.mockReset(); model.choose.mockReset();
    return { ...d, draft: null, asked: [ROOF] };
  };
  const reply = async (answer: string, got: object | null) => {
    const d = await waiting();
    model.choose.mockRejectedValue(new model.Busy());
    if (got) model.ask.mockResolvedValueOnce({ answers: [{ id: ROOF, value: null, notBefore: null, notAfter: null, ...got }] }).mockRejectedValue(new model.Busy());
    else model.ask.mockRejectedValue(new model.Busy());
    return run({ ...d, reply: { answers: [{ gap: ROOF, question: "Roof year?", answer }], files: [] } });
  };
  it("uses an exact answer", async () => {
    const r = await reply("It was 2014", { value: "2014" });
    expect(r.status()).toBe("ready");
    expect(r.data).toMatchObject({ reply: null, answers: { [ROOF]: "2014" }, assessment: { recommendation: { action: "quote" } } });
  });
  it("uses a vague answer when it is enough", async () => {
    const r = await reply("Redone after the 2019 storm", { notBefore: 2019 });
    expect(r.status()).toBe("ready");
    expect(r.data.assessment!.gaps[0]).toMatchObject({ result: "non_blocking", sweep: { segments: [{ from: 2019, outcome: "quote" }] } });
    expect(r.data.draft).toBeNull();
  });
  it("asks once more, quoting them, when a vague answer isn't enough", async () => {
    const r = await reply("Some time after 1995", { notBefore: 1995 });
    expect(r.status()).toBe("blocked");
    expect(r.data).toMatchObject({ unclear: { [ROOF]: "Some time after 1995" }, asked: [], draft: { questions: [{ gap: ROOF }] } });
  });
  it("ignores a year the broker never wrote", async () => {
    const r = await reply("No idea, sorry", { value: "2015" });
    expect(r.data.submission!.buildings[0].roofYear).toEqual(MISSING);
    expect(r.data.assessment!.recommendation).toBeNull();
  });
  it("hands an unanswered question to an assistant instead of asking again", async () => {
    const r = await reply("  ", null);
    expect(r.data.tasks).toMatchObject([{ kind: "check", gap: ROOF }]);
    expect(r.data.draft).toBeNull();
  });
  it("still understands a plain answer when the models are down", async () => {
    expect((await reply("2016", null)).status()).toBe("ready");
  });
  it.each(["Before 2010", "After 1995", "Not sure", "2009 or 2016"])("doesn't take %s for an exact answer when the models are down", async (answer) => {
    const r = await reply(answer, null);
    expect(r.data.submission!.buildings[0].roofYear).toEqual(MISSING);
    expect(r.data.assessment!.recommendation).toBeNull();
  });
  it.each([["I will ask the owner", "yes", null], ["Not sure", "no", null], ["Yes, throughout", "yes", "yes"], ["It isn't sprinklered", "no", "no"], ["It isn't sprinklered", "yes", null], ["$62 million", "62", null], ["$62 million", "$62 million", "$62 million"]])("%s, read as %s", async (answer, value, want) => {
    model.ask.mockResolvedValue({ answers: [{ id: "x", value, notBefore: null, notAfter: null }] });
    expect((await understandReply(start(), { answers: [{ gap: "x", question: "?", answer }], files: [] }, []))[0].value).toBe(want);
  });
  it("never undoes a referral a person made", async () => {
    busy();
    const d = { ...start({}, { payroll: MISSING }), handedOver: true, asked: ["payroll"], referredTo: "senior" as const, reply: { answers: [{ gap: "payroll", question: "Payroll?", answer: "900000" }], files: [] } };
    const r = await run(d);
    expect([r.status(), r.route(), r.data.submission!.payroll]).toEqual(["ready", "senior", 900_000]);
    expect((await run({ ...d, referredTo: undefined })).route()).toBe("underwriter");
  });
  it("keeps an answer with its building when a new schedule changes the order", () => {
    const d = { ...start(), submission: { ...start().submission!, buildings: [b(), b({ id: "b2", name: "Annex" })] }, addresses: { b1: "1 Elm St", b2: "2 Elm St" }, answers: { [ROOF]: "2020", "buildings.b2.roofYear": "2001", payroll: "5" }, asked: [ROOF], lookups: [{ building: "b1", address: "1 Elm St", found: null }] };
    const next = { ...d.submission, buildings: [b({ id: "p1", name: "Warehouse" }), b({ id: "p2", name: "Hotel" })] };
    expect(carryOver(d, { submission: next, addresses: { p1: "9 Oak St", p2: "1 Elm St" } })).toMatchObject({ answers: { "buildings.p2.roofYear": "2020", payroll: "5" }, asked: ["buildings.p2.roofYear"], lookups: [{ building: "p2" }] });
    expect(Object.keys(carryOver(d, { submission: next, addresses: { p1: "9 Oak St", p2: "1 Elm St" } }).answers)).toHaveLength(2);
  });
});

describe("the pattern in the brief", () => {
  const claims = [["2022-06-08", 84_200, "Refrigeration failure, spoiled stock"], ["2023-02-17", 61_500, "Ammonia leak, clean-up"], ["2024-08-11", 102_300, "Refrigeration failure, spoiled stock"]]
    .map(([date, paid, cause], i) => ({ id: `claim${i + 1}`, date, paid, cause }) as { id: string; date: string; paid: number; cause: string });
  const d: CaseData = { ...start({}, { claims }), sources: Object.fromEntries(claims.map((c, i) => [`claims.${c.id}.paid`, { doc: "claims", key: `1:${i}`, where: "Claims.pdf, page 1" }])) };
  it("counts and adds up in code, and points at every row", () => expect(repeatedCause(d, "Refrigeration failure, spoiled stock")).toEqual({
    text: "Refrigeration failure is a repeated cause of loss: 2 of the 3 claims and $186,500 of the $248,000 paid (75%), in 2022 and 2024.",
    sources: [{ doc: "claims", key: "1:0", also: ["1:2"], where: "Claims.pdf, 2 places" }],
  }));
  it.each([null, "", "Poor maintenance", "Ammonia leak", "Refrigeration failure 9 times"])("is left out when the documents don't show it: %s", (theme) => expect(repeatedCause(d, theme)).toBeNull());
  it("leaves the money out when an amount wasn't read", () => {
    const unread = { ...d, submission: { ...d.submission!, claims: [{ ...claims[0], paid: { unknown: "uncertain" as const } }, claims[1], claims[2]] } };
    expect(repeatedCause(unread, "Refrigeration failure")!.text).toBe("Refrigeration failure is a repeated cause of loss: 2 of the 3 claims, in 2022 and 2024.");
  });
});

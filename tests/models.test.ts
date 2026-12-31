import { APICallError } from "ai";
import { beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { ask, ModelsUnavailable, type Trace } from "@/agents/models";

const generate = vi.hoisted(() => vi.fn());
vi.mock("ai", async (real) => ({ ...(await real<typeof import("ai")>()), generateText: generate }));
beforeEach(() => { generate.mockReset(); vi.spyOn(console, "error").mockImplementation(() => {}); });

const call = (trace: Trace = []) => ask({ purpose: "Test", instructions: "", messages: [], trace, schema: z.object({ n: z.number() }), reject: (x) => (x.n < 0 ? "Too small" : null) });
const says = (n: number) => ({ output: { n }, usage: { totalTokens: 1 } });

it("moves to the other model when one fails or gives an answer that can't be right", async () => {
  generate.mockRejectedValueOnce(new Error("Busy")).mockResolvedValueOnce(says(3));
  expect(await call()).toEqual({ n: 3 });
  const trace: Trace = [];
  generate.mockResolvedValueOnce(says(-1)).mockResolvedValueOnce(says(4));
  expect(await call(trace)).toEqual({ n: 4 });
  expect(trace.map((t) => t.ok)).toEqual([false, true]);
  expect(new Set(trace.map((t) => t.model)).size).toBe(2);
});
it("stops at once when the key is refused, and says so in the log", async () => {
  generate.mockRejectedValue(new APICallError({ message: "API key not valid", url: "", requestBodyValues: { secret: "client data" }, statusCode: 400 }));
  await expect(call()).rejects.toThrow(ModelsUnavailable);
  expect(generate).toHaveBeenCalledTimes(1);
  expect(vi.mocked(console.error).mock.calls.flat().join()).toMatch(/API key not valid/);
  expect(vi.mocked(console.error).mock.calls.flat().join()).not.toMatch(/client data/);
});
it("starts no call once the run is out of time, so plain code can still finish", async () => {
  await expect(call(Object.assign([], { until: Date.now() + 1000 }))).rejects.toThrow(ModelsUnavailable);
  expect(generate).not.toHaveBeenCalled();
});

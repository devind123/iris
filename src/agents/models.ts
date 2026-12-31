import { google } from "@ai-sdk/google";
import { APICallError, generateText, Output, type ModelMessage, type ToolSet } from "ai";
import type { z } from "zod";
import { logError } from "@/lib/log";

/* Free-tier models. Each has its own daily limit, and the free tier is often
   busy, so every call can move to the other model. */
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;
type ModelId = (typeof MODELS)[number];
// IRIS_SWAP_MODELS lets the evaluation check that the backup can do the whole job.
const swap = process.env.IRIS_SWAP_MODELS === "1";
export const PRIMARY: ModelId = MODELS[swap ? 1 : 0];
export const SECOND: ModelId = MODELS[swap ? 0 : 1];

type Call = { purpose: string; model: string; ms: number; tokens: number; ok: boolean };
/** Every model call made for a case, for the record and for limits. `until` is when the calls have to stop. */
export type Trace = Call[] & { until?: number };

const TIMEOUT = 40_000;
/** With less time than this left, a call isn't worth starting. */
const TOO_LATE = 4_000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Thrown when no model answered. The case then goes to a person, never lost. */
export class ModelsUnavailable extends Error {}

type Shared = {
  purpose: string; instructions: string; messages: ModelMessage[]; trace: Trace; prefer?: ModelId;
  /** Stay on this model, for a second read that has to be independent. */
  only?: boolean;
  /** How long one try may take. Shorter when a person is waiting. */
  timeout?: number;
  /** Tell the next try what was wrong with the last answer. */
  explain?: boolean;
};

const isRefused = (error: unknown) => APICallError.isInstance(error) && (error.statusCode === 401 || error.statusCode === 403 || /api key/i.test(error.message));

/** Tries the given model, then the other, twice each. */
async function attempt<T>({ purpose, trace, prefer = PRIMARY, only = false, timeout = TIMEOUT }: Shared, run: (id: ModelId, signal: AbortSignal, wrong: string | null) => Promise<{ answer: T; tokens: number; problem: string | null }>): Promise<T> {
  const other: ModelId = prefer === PRIMARY ? SECOND : PRIMARY;
  const order = only ? [prefer, prefer, prefer] : [prefer, other, prefer, other];
  let last: unknown;
  let wrong: string | null = null;
  for (const [i, id] of order.entries()) {
    if (i > 0) await pause(only ? 1500 * i : i > 1 ? 2000 : 200);
    const start = Date.now();
    const left = (trace.until ?? Infinity) - start;
    if (left < TOO_LATE) { last ??= new Error("Out of time"); break; }
    try {
      const { answer, tokens, problem } = await run(id, AbortSignal.timeout(Math.min(timeout, left)), wrong);
      trace.push({ purpose, model: id, ms: Date.now() - start, tokens, ok: !problem });
      if (!problem) return answer;
      last = new Error(problem);
      wrong = problem;
    } catch (error) {
      last = error;
      trace.push({ purpose, model: id, ms: Date.now() - start, tokens: 0, ok: false });
      if (isRefused(error)) break; // a bad key fails the same way every time
    }
  }
  logError(`model, ${purpose}`, last);
  throw new ModelsUnavailable(`No model answered for "${purpose}"`, { cause: last });
}

/** Asks for structured data. */
export function ask<T>({ schema, reject, ...shared }: Shared & {
  schema: z.ZodType<T>;
  /** Says what is wrong with an answer that fits the schema but can't be right. */
  reject?: (answer: T) => string | null;
}): Promise<T> {
  return attempt(shared, async (id, abortSignal, wrong) => {
    const messages: ModelMessage[] = wrong && shared.explain ? [...shared.messages, { role: "user", content: `A check refused your last answer: ${wrong}. Answer again and put that right.` }] : shared.messages;
    const { output, usage } = await generateText({
      model: google(id), instructions: shared.instructions, messages, output: Output.object({ schema }), temperature: 0, maxRetries: 0, abortSignal,
    });
    return { answer: output, tokens: usage.totalTokens ?? 0, problem: reject?.(output) ?? null };
  });
}

/** Lets the model pick exactly one tool. The caller decides whether to run it. */
export function choose({ tools, ...shared }: Shared & { tools: ToolSet }): Promise<{ tool: string; input: unknown }> {
  return attempt(shared, async (id, abortSignal) => {
    const { toolCalls, usage } = await generateText({
      model: google(id), instructions: shared.instructions, messages: shared.messages, tools, toolChoice: "required", temperature: 0, maxRetries: 0, abortSignal,
    });
    const call = toolCalls[0];
    return { answer: { tool: call?.toolName ?? "", input: call?.input }, tokens: usage.totalTokens ?? 0, problem: !call ? "No tool was chosen" : call.invalid ? "The tool was called with bad input" : null };
  });
}

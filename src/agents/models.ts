import { google } from "@ai-sdk/google";
import { generateText, Output, type ModelMessage } from "ai";
import type { z } from "zod";

/* Free-tier models. Each has its own daily limit, and the free tier is often
   busy, so every call can move to the other model. */
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;
type ModelId = (typeof MODELS)[number];
// IRIS_SWAP_MODELS lets the evaluation check that the backup can do the whole job.
const swap = process.env.IRIS_SWAP_MODELS === "1";
export const PRIMARY: ModelId = MODELS[swap ? 1 : 0];
export const SECOND: ModelId = MODELS[swap ? 0 : 1];

export type Call = { purpose: string; model: string; ms: number; tokens: number; ok: boolean };
/** Collects every model call made for a case, for the record and for limits. */
export type Trace = Call[];

const TIMEOUT = 40_000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Thrown when no model answered. The case then goes to a person, never lost. */
export class ModelsUnavailable extends Error {}

/** Asks for structured data. Tries the given model, then the other, twice each. */
export async function ask<T>({ purpose, schema, instructions, messages, trace, prefer = PRIMARY, only = false, reject }: {
  purpose: string; schema: z.ZodType<T>; instructions: string; messages: ModelMessage[]; trace: Trace; prefer?: ModelId;
  /** Stay on this model, for a second read that has to be independent. */
  only?: boolean;
  /** Says what is wrong with an answer that fits the schema but can't be right. */
  reject?: (answer: T) => string | null;
}): Promise<T> {
  const other: ModelId = prefer === PRIMARY ? SECOND : PRIMARY;
  const order = only ? [prefer, prefer, prefer] : [prefer, other, prefer, other];
  let last: unknown;
  for (const [i, id] of order.entries()) {
    if (i > 0) await pause(only ? 1500 * i : i > 1 ? 2000 : 200);
    const start = Date.now();
    try {
      const { output, usage } = await generateText({
        model: google(id), instructions, messages, output: Output.object({ schema }), temperature: 0, maxRetries: 0, abortSignal: AbortSignal.timeout(TIMEOUT),
      });
      const problem = reject?.(output) ?? null;
      trace.push({ purpose, model: id, ms: Date.now() - start, tokens: usage.totalTokens ?? 0, ok: !problem });
      if (!problem) return output;
      last = new Error(problem);
      continue;
    } catch (error) {
      last = error;
      trace.push({ purpose, model: id, ms: Date.now() - start, tokens: 0, ok: false });
    }
  }
  throw new ModelsUnavailable(`No model answered for "${purpose}"`, { cause: last });
}

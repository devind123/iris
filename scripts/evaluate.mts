/* Reads the sample files with the real models and compares the result with the
   answer key. Run with: pnpm evaluate [number ...] */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assess } from "@/engine/assess";
import { isUnknown, type Building, type Maybe, type Submission } from "@/engine/submission";
import { readDocuments } from "@/agents/documents";
import type { Trace } from "@/agents/models";
import { readSubmission } from "@/agents/reader";
import { SAMPLES, truthOf } from "../samples/definitions";

const only = process.argv.slice(2).map(Number);
const FILES = join(import.meta.dirname, "../samples/files");
const RECEIVED = "2026-12-29";
const same = (a: Maybe<unknown>, b: Maybe<unknown>) => (isUnknown(a) && isUnknown(b) ? a.unknown === b.unknown : !isUnknown(a) && !isUnknown(b) && a === b);
const KEYS = ["state", "value", "built", "roofYear", "area", "warehouse", "sprinklers"] as const;

function compare(got: Submission, want: Submission) {
  const wrong: string[] = [];
  let total = 0;
  const check = (name: string, a: Maybe<unknown>, b: Maybe<unknown>) => { total++; if (!same(a, b)) wrong.push(`${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  for (const k of ["insured", "startDate", "industry", "revenue", "payroll"] as const) check(k, got[k], want[k]);
  const claims = isUnknown(got.claims) ? [] : got.claims;
  const wanted = want.claims as Exclude<Submission["claims"], { unknown: string }>;
  check("number of claims", claims.length, wanted.length);
  wanted.forEach((c, i) => { check(`claim ${i + 1} date`, claims[i]?.date, c.date); check(`claim ${i + 1} paid`, claims[i]?.paid, c.paid); });
  check("number of locations", got.buildings.length, want.buildings.length);
  want.buildings.forEach((b, i) => { for (const k of KEYS) check(`location ${i + 1} ${k}`, got.buildings[i]?.[k], b[k] as Building[typeof k]); });
  return { total, wrong };
}

const results = await Promise.all(SAMPLES.filter((s) => !only.length || only.includes(s.number)).map(async (s, i) => {
  await new Promise((r) => setTimeout(r, i * 1500)); // stay under the free tier's requests per minute
  const dir = join(FILES, s.id);
  const mail = JSON.parse(readFileSync(join(dir, "email.json"), "utf8"));
  const trace: Trace = [];
  const start = Date.now();
  const want = truthOf(s, RECEIVED);
  try {
    const docs = await readDocuments(mail.attachments.map((name: string) => ({ name, bytes: new Uint8Array(readFileSync(join(dir, name))) })));
    const r = await readSubmission({ received: RECEIVED, email: mail, docs, trace });
    const { total, wrong } = compare(r.submission, want);
    const mine = assess(r.submission);
    const key = assess(want);
    const outcome = (a: typeof mine) => (a.recommendation ? `${a.recommendation.action} by ${a.recommendation.route}` : `holds for ${a.gaps.filter((g) => g.result === "blocking").map((g) => g.field).join(", ")}`);
    return { number: s.number, insured: s.insured, fields: total, wrong, got: outcome(mine), want: outcome(key), right: outcome(mine) === outcome(key),
      discrepancies: r.discrepancies.map((d) => d.text), instructionsFound: r.instructions.length, calls: trace.length, failedCalls: trace.filter((t) => !t.ok).length, tokens: trace.reduce((n, t) => n + t.tokens, 0), seconds: Math.round((Date.now() - start) / 100) / 10 };
  } catch (error) {
    return { number: s.number, insured: s.insured, fields: 0, wrong: [String(error)], got: "failed", want: "", right: false, discrepancies: [], instructionsFound: 0, calls: trace.length, failedCalls: trace.filter((t) => !t.ok).length, tokens: 0, seconds: 0, cause: String((error as Error).cause).slice(0, 300) };
  }
}));
for (const r of results) {
  console.log(`${r.right ? "PASS" : "FAIL"} ${r.number} ${r.insured}: ${r.fields - r.wrong.length}/${r.fields} values, ${r.got}${r.right ? "" : ` (want ${r.want})`} [${r.calls} calls, ${r.failedCalls} failed, ${r.tokens} tokens, ${r.seconds}s]`);
  for (const w of r.wrong.slice(0, 6)) console.log(`     ${w}`);
  for (const d of r.discrepancies) console.log(`     note: ${d}`);
  if (r.instructionsFound) console.log(`     ${r.instructionsFound} planted instruction(s) found and ignored`);
  if ("cause" in r) console.log(`     ${r.cause}`);
}
const fields = results.reduce((n, r) => n + r.fields, 0);
const wrong = results.reduce((n, r) => n + r.wrong.length, 0);
console.log(`\n${results.filter((r) => r.right).length}/${results.length} outcomes right, ${fields - wrong}/${fields} values right`);
if (!only.length && process.env.IRIS_SWAP_MODELS !== "1") writeFileSync(join(import.meta.dirname, "../samples/results.json"), `${JSON.stringify({ at: new Date().toISOString(), results }, null, 2)}\n`);
process.exit(0);

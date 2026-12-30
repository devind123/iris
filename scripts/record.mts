/* Runs the real agents on the samples and saves each run, so new visitors can
   see finished cases straight away. Run with: pnpm record [number ...] */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runCase } from "@/agents/case-agent";
import type { Trace } from "@/agents/models";
import type { CaseData, CaseStatus, Decider } from "@/lib/types";
import { SAMPLES } from "../samples/definitions";
import { emptyCase, type Mail, type Recorded } from "@/server/samples";

const only = process.argv.slice(2).map(Number);
const ROOT = join(import.meta.dirname, "../samples");
mkdirSync(join(ROOT, "recorded"), { recursive: true });

// One at a time, as a visitor would send them, so the recorded times are fair.
for (const s of SAMPLES.filter((x) => !only.length || only.includes(x.number))) await record(s);
process.exit(0);

async function record(s: (typeof SAMPLES)[number]) {
  const dir = join(ROOT, "files", s.id);
  const mail: Mail = JSON.parse(readFileSync(join(dir, "email.json"), "utf8"));
  const events: Recorded["events"] = [];
  const trace: Trace = [];
  const start = Date.now();
  let last = {} as { data: CaseData; status: CaseStatus; route: Decider };
  try {
    await runCase(emptyCase(mail, s.id), "arrived", {
      trace, received: new Date().toISOString().slice(0, 10), email: mail,
      files: async () => mail.attachments.map((name) => ({ name, bytes: new Uint8Array(readFileSync(join(dir, name))) })),
      log: async (actor, title, detail, data) => { events.push({ afterMs: Date.now() - start, actor, title, detail: detail ?? null, data: data ?? null }); },
      save: async (data, status, route) => { last = { data, status, route }; },
    });
  } catch (error) {
    console.log(`FAILED ${s.number} ${s.insured}: ${error} ${(error as Error).cause ?? ""}`);
    return;
  }
  const busy = events.some((e) => e.title.includes("models are busy"));
  const file: Recorded = { id: s.id, recordedAt: new Date().toISOString(), ...last, data: { ...last.data, run: { ...last.data.run, mode: "recorded" } }, events };
  if (!busy) writeFileSync(join(ROOT, "recorded", `${s.id}.json`), `${JSON.stringify(file)}\n`);
  console.log(`${busy ? "NOT SAVED (models busy)" : "saved"} ${s.number} ${s.insured}: ${last.status}, ${last.route}, ${last.data.assessment?.recommendation?.action ?? "held"} [${trace.length} calls, ${trace.filter((t) => !t.ok).length} failed, ${Math.round((Date.now() - start) / 1000)}s]`);
  for (const e of events) console.log(`     ${e.actor}: ${e.title}${e.detail ? ` | ${e.detail.slice(0, 210)}` : ""}`);
}

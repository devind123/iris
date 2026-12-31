import "server-only";
import { runCase, type Wake } from "@/agents/case-agent";
import { ModelsUnavailable, type Trace } from "@/agents/models";
import { isoDay } from "@/lib/format";
import { logError } from "./log";
import type { Store } from "./store";

/** One run of the case agent for one event. Whatever happens, the case ends in a state a person can act on. */
export async function wakeAgent(store: Store, workspace: string, id: string, wake: Wake) {
  const file = await store.claim(workspace, id);
  if (!file) return; // another run has it
  const trace: Trace = [];
  try {
    const inbound = (await store.listThread(workspace, id)).filter((m) => m.direction === "in");
    const mail = inbound[0];
    await runCase(file.data, file.data.submission ? wake : "arrived", {
      trace, received: isoDay(file.receivedAt),
      email: { from: mail.sender, subject: mail.subject, body: mail.body },
      files: () => Promise.all(inbound.flatMap((m) => m.attachments).map(async (name) => ({ name, bytes: (await store.getFile(workspace, file, name)) ?? new Uint8Array() }))),
      log: async (actor, title, detail, data) => { await store.log(workspace, id, actor, title, detail, data); },
      save: async (data, status, route) => { await store.save(workspace, id, data, status, route); },
    });
  } catch (error) {
    logError(`run ${id}`, error);
    await store.log(workspace, id, "Iris", error instanceof ModelsUnavailable ? "The AI models didn't answer" : "Something went wrong while reading this file", "The submission is safe. An assistant can try again or handle it by hand.");
    await store.fail(workspace, id);
  }
}

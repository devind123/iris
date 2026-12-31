"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { answerQuestion, material } from "@/agents/ask";
import type { Wake } from "@/agents/case-agent";
import { ModelsUnavailable } from "@/agents/models";
import { isRole } from "@/lib/people";
import type { Turn } from "@/lib/types";
import { db } from "@/server/db";
import { logError } from "@/server/log";
import { wakeAgent } from "@/server/run";
import { session } from "@/server/session";
import { createStore, UserError, type Store } from "@/server/store";

export type Result = { error: string } | { ok: true };

async function attempt(run: () => Promise<void>): Promise<Result> {
  try {
    await run();
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    logError("action", error);
    return { error: "Something went wrong and nothing was saved. Please try again." };
  }
  refresh();
  return { ok: true };
}

/** Lets the agent work after the page has answered. The case page follows along. */
const inBackground = (store: Store, workspace: string, id: string, wake: Wake) => after(() => wakeAgent(store, workspace, id, wake));

const ROLE_COOKIE = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 } as const;
export async function switchRole(role: string) {
  if (!isRole(role)) return;
  (await cookies()).set("iris_role", role, ROLE_COOKIE);
  refresh();
}

/** From the welcome page: take a role and go to the right screen. */
export async function startAs(role: string, to: string) {
  if (isRole(role)) (await cookies()).set("iris_role", role, ROLE_COOKIE);
  redirect(/^\/(cases|inbox|work)[\w/?=-]*$/.test(to) ? to : "/work");
}

const MAX_FILES = 6;
const MAX_TOTAL = 4 * 1024 * 1024;
const Id = z.string().max(80);

const DecideInput = z.object({ id: Id, action: z.enum(["quote", "decline", "refer"]), reason: z.string().max(2000) });
export async function decide(input: z.infer<typeof DecideInput>) {
  return attempt(async () => {
    const { id, action, reason } = DecideInput.parse(input);
    const { store, workspace, role } = await session();
    await store.decide(workspace, id, role, action, reason);
  });
}

const RequestInput = z.object({ id: Id, body: z.string().max(5000) });
export async function sendRequest(input: z.infer<typeof RequestInput>) {
  return attempt(async () => {
    const { id, body } = RequestInput.parse(input);
    const { store, workspace, role } = await session();
    await store.sendRequest(workspace, id, role, body);
  });
}

const TaskInput = z.object({ id: Id, gap: z.string().max(80), value: z.string().trim().min(1).max(200).nullable() });
export async function answerTask(input: z.infer<typeof TaskInput>) {
  return attempt(async () => {
    const parsed = TaskInput.safeParse(input);
    if (!parsed.success) throw new UserError("Enter a value first.");
    const { id, gap, value } = parsed.data;
    const { store, workspace, role, who } = await session();
    await store.answerTask(who, id, role, gap, value);
    inBackground(store, workspace, id, "person");
  });
}

/** Tries again after the models failed, or after a run died half way. */
export async function retry(input: string) {
  return attempt(async () => {
    const id = Id.parse(input);
    const { store, workspace, who } = await session();
    await store.restart(who, id);
    inBackground(store, workspace, id, "arrived");
  });
}

export async function runSample(input: string): Promise<{ error: string }> {
  const { store, workspace, who } = await session();
  let id: string;
  try {
    id = await store.openLive(who, { sampleId: Id.parse(input) });
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
  inBackground(store, workspace, id, "arrived");
  redirect(`/cases/${id}`);
}

/** Marks an email, or every email of a case, as read. */
export async function markRead(input: { message: string } | { caseId: string }) {
  const parsed = z.union([z.object({ message: z.string().regex(/^\d{1,18}$/) }), z.object({ caseId: Id })]).parse(input);
  const { store, workspace } = await session();
  await store.markRead(workspace, parsed);
  refresh();
}

const AskInput = z.object({ id: Id, question: z.string().trim().min(2).max(400) });
/** Answers one question about one file. */
export async function askIris(input: z.infer<typeof AskInput>): Promise<{ error: string } | { turn: Turn }> {
  const parsed = AskInput.safeParse(input);
  if (!parsed.success) return { error: "Ask a question of up to 400 characters." };
  const { id, question } = parsed.data;
  const { store, workspace, who } = await session();
  try {
    const [file, thread, events, before] = await Promise.all([store.getCase(workspace, id), store.listThread(workspace, id), store.listEvents(workspace, id), store.listQuestions(workspace, id)]);
    if (!file) return { error: "This case no longer exists." };
    if (!file.data.submission) return { error: "Iris is still reading this file. Ask again in a moment." };
    const names = thread.filter((m) => m.direction === "in").flatMap((m) => m.attachments);
    const files = await Promise.all(names.map(async (name) => ({ name, bytes: (await store.getFile(workspace, file, name)) ?? new Uint8Array() })));
    const turn = await store.startQuestion(who, id, question);
    const answer = await answerQuestion(file.data.submission, await material(file, files, thread, events), question, before, []);
    await store.answerQuestion(workspace, turn, answer);
    return { turn: { id: turn, question, ...answer } };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    if (error instanceof ModelsUnavailable) logError("ask", error);
    if (error instanceof ModelsUnavailable) return { error: "Iris couldn't answer that reliably just now. Try again, or word it another way." };
    logError("ask", error);
    return { error: "Something went wrong. Please try again." };
  }
}

/** Checks files from an upload form. Returns what is wrong, or the files. */
function checkFiles(form: FormData): { error: string } | File[] {
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES) return { error: `Attach up to ${MAX_FILES} files.` };
  if (files.some((f) => !/\.(pdf|xlsx)$/i.test(f.name))) return { error: "Only PDF and .xlsx files can be read." };
  if (new Set(files.map((f) => f.name)).size < files.length) return { error: "Two files have the same name. Rename one of them." };
  if (files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL) return { error: "The files are over 4 MB together. Try smaller ones." };
  return files;
}
const bytesOf = (files: File[]) => Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));

/** The broker's side. No workspace cookie here: the private link is the only key. */
export async function replyAsBroker(_: { error: string } | { sent: true } | null, form: FormData): Promise<{ error: string } | { sent: true }> {
  const token = String(form.get("token") ?? "").slice(0, 64);
  const files = checkFiles(form);
  if (!Array.isArray(files)) return files;
  const store = createStore(await db());
  try {
    const answers = form.getAll("answer").slice(0, 40).map((a) => String(a).slice(0, 500));
    const woken = await store.takeReply(token, answers, await bytesOf(files));
    if (woken) inBackground(store, woken.workspace, woken.caseId, "reply");
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    logError("broker reply", error);
    return { error: "Something went wrong and nothing was sent. Please try again." };
  }
  return { sent: true };
}

export async function sendOwn(_: { error: string } | null, form: FormData): Promise<{ error: string }> {
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);
  const insured = text("insured", 80);
  if (!insured) return { error: "Add the name of the business." };
  const files = checkFiles(form);
  if (!Array.isArray(files)) return files;
  if (!files.length) return { error: "Attach at least one PDF or .xlsx file." };
  const { store, workspace, who } = await session();
  let id: string;
  try {
    id = await store.openLive(who, {
      mail: { from: "You, Demo broker", address: "you@broker.example", subject: `New submission: ${insured}`, body: text("message", 4000) || `Please find attached a submission for ${insured}.`, attachments: files.map((f) => f.name) },
      files: await bytesOf(files),
    });
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
  inBackground(store, workspace, id, "arrived");
  redirect(`/cases/${id}`);
}

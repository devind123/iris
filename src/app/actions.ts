"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { isRole } from "@/lib/people";
import { session } from "@/server/session";
import { UserError } from "@/server/store";

export type Result = { error: string } | { ok: true };

async function attempt(run: () => Promise<void>): Promise<Result> {
  try {
    await run();
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    console.error(error);
    return { error: "Something went wrong and nothing was saved. Please try again." };
  }
  refresh();
  return { ok: true };
}

export async function switchRole(role: string) {
  if (!isRole(role)) return;
  (await cookies()).set("iris_role", role, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  refresh();
}

const DecideInput = z.object({ id: z.string().max(80), action: z.enum(["quote", "decline", "refer"]), reason: z.string().max(2000) });
export async function decide(input: z.infer<typeof DecideInput>) {
  return attempt(async () => {
    const { id, action, reason } = DecideInput.parse(input);
    const { store, workspace, role } = await session();
    await store.decide(workspace, id, role, action, reason);
  });
}

const RequestInput = z.object({ id: z.string().max(80), body: z.string().max(5000) });
export async function sendRequest(input: z.infer<typeof RequestInput>) {
  return attempt(async () => {
    const { id, body } = RequestInput.parse(input);
    const { store, workspace, role } = await session();
    await store.sendRequest(workspace, id, role, body);
  });
}

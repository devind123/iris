import "server-only";
import { createHmac } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { cache } from "react";
import { isRole } from "@/lib/people";
import type { Role } from "@/lib/types";
import { db } from "./db";
import { logError } from "@/lib/log";
import { createStore } from "./store";

/** Where a request came from, as a keyed hash that can't be turned back into an address. The host sets this header itself. */
async function networkOf(): Promise<string | null> {
  const address = process.env.VERCEL ? (await headers()).get("x-real-ip") : null;
  return address ? createHmac("sha256", process.env.DATABASE_URL ?? "").update(address).digest("hex").slice(0, 32) : null;
}

/** The visitor's workspace as it stands, without making one. proxy.ts guarantees the cookie. */
export const visitor = cache(async () => {
  const workspace = (await cookies()).get("iris_ws7")?.value;
  if (!workspace) throw new Error("Missing workspace cookie");
  return { workspace, store: createStore(await db()) };
});

/** The visitor's workspace, role and data. */
export const session = cache(async () => {
  const [{ workspace, store }, jar, network] = await Promise.all([visitor(), cookies(), networkOf()]);
  const saved = jar.get("iris_role")?.value;
  const role: Role = isRole(saved) ? saved : "underwriter";
  // Each new visitor clears out a few old ones.
  if (await store.ensureWorkspace(workspace)) after(() => store.clearExpired().catch((error) => logError("clear expired", error)));
  return { workspace, role, store, who: { workspace, network } };
});

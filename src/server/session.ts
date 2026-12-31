import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { isRole } from "@/lib/people";
import type { Role } from "@/lib/types";
import { db } from "./db";
import { createStore } from "./store";

/** The visitor's workspace, role and data. proxy.ts guarantees the workspace cookie. */
export const session = cache(async () => {
  const jar = await cookies();
  const workspace = jar.get("iris_ws6")?.value;
  if (!workspace) throw new Error("Missing workspace cookie");
  const saved = jar.get("iris_role")?.value;
  const role: Role = isRole(saved) ? saved : "underwriter";
  const store = createStore(await db());
  await store.ensureWorkspace(workspace);
  return { workspace, role, store };
});

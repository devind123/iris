import { cookies } from "next/headers";
import { Shell } from "@/components/shell/shell";
import { needsRole } from "@/lib/work";
import { session } from "@/server/session";

/** Agent runs carry on after the page has answered, for up to five minutes. */
export const maxDuration = 300;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ store, workspace, role }, jar] = await Promise.all([session(), cookies()]);
  const cases = await store.listCases(workspace);
  return (
    <Shell role={role} waiting={cases.filter((c) => needsRole(c, role)).length} startCollapsed={jar.get("iris_rail")?.value === "collapsed"}>{children}</Shell>
  );
}

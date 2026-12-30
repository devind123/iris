import { cookies } from "next/headers";
import { Shell } from "@/components/shell/shell";
import { needsRole, rowFor } from "@/lib/work";
import { session } from "@/server/session";
import { LIVE_LIMITS } from "@/server/store";

/** Agent runs carry on after the page has answered, for up to five minutes. */
export const maxDuration = 300;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ store, workspace, role }, jar] = await Promise.all([session(), cookies()]);
  const [cases, left] = await Promise.all([store.listCases(workspace), store.liveRunsLeft(workspace)]);
  const files = cases.map((c) => {
    const { label, tone, outcome } = rowFor(c, role);
    return { id: c.id, insured: c.data.insured, business: c.data.business, broker: c.data.broker.firm, label, tone, outcome, mine: needsRole(c, role) };
  });
  return (
    <Shell role={role} files={files} liveRuns={{ left, of: LIVE_LIMITS.perVisitor }} startCollapsed={jar.get("iris_rail")?.value === "collapsed"}>{children}</Shell>
  );
}

import { Rail } from "@/components/shell/rail";
import { needsRole } from "@/lib/work";
import { session } from "@/server/session";

/** Agent runs carry on after the page has answered, for up to five minutes. */
export const maxDuration = 300;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { store, workspace, role } = await session();
  const cases = await store.listCases(workspace);
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <Rail role={role} waiting={cases.filter((c) => needsRole(c, role)).length} />
      <main className="min-w-0">{children}</main>
    </div>
  );
}

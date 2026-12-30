import { Rail } from "@/components/shell/rail";
import { needsRole } from "@/lib/work";
import { session } from "@/server/session";

/** Agent runs carry on after the page has answered, for up to five minutes. */
export const maxDuration = 300;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { store, workspace, role } = await session();
  const cases = await store.listCases(workspace);
  const mine = cases.filter((c) => needsRole(c, role));
  return (
    <div className="min-h-dvh bg-[linear-gradient(185deg,#02183a_0%,#04306a_58%,#1c62ab_100%)] md:grid md:grid-cols-[256px_minmax(0,1fr)]">
      <Rail role={role} waiting={mine.length} next={mine.slice(0, 6).map((c) => ({ id: c.id, insured: c.data.insured, business: c.data.business }))} />
      <main className="min-h-dvh min-w-0 bg-paper md:my-2 md:mr-2 md:h-[calc(100dvh-16px)] md:min-h-0 md:overflow-y-auto md:rounded-2xl">{children}</main>
    </div>
  );
}

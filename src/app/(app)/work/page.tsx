import { CircleCheck, Mail, Plus, Scale, UserRoundCheck, X, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Follow } from "@/components/shell/follow";
import { buttonVariants } from "@/components/ui/button";
import { FileTable } from "@/components/work/file-table";
import { money } from "@/lib/format";
import { PEOPLE } from "@/lib/people";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { needsRole, STAGES, stageOf, type Stage } from "@/lib/work";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "My work" };

const EMPTY: Record<Role, string> = {
  assistant: "New requests and checks appear here as submissions arrive.",
  underwriter: "The files below are on their way to you.",
  senior: "Files between $10M and $50M come here, and anything an underwriter refers.",
  cuo: "Files above $50M come here, and anything a senior underwriter refers.",
  compliance: "Open any file below to read its full record.",
};
const LOOK: Record<Stage, { icon: LucideIcon; tile: string; bar: string }> = {
  assistant: { icon: UserRoundCheck, tile: "bg-person-tint text-person-ink", bar: "bg-person" },
  broker: { icon: Mail, tile: "bg-[#f0e8df] text-[#6b4f33]", bar: "bg-[#c9b8a4]" },
  underwriter: { icon: Scale, tile: "bg-refer-tint text-refer", bar: "bg-[#4d95d8]" },
  decided: { icon: CircleCheck, tile: "bg-quote-tint text-quote", bar: "bg-[#3f9d6d]" },
};

export default async function WorkPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const [{ store, workspace, role }, query] = await Promise.all([session(), searchParams]);
  const cases = await store.listCases(workspace);
  const stage = STAGES.find((s) => s.id === query.stage);
  const mine = cases.filter((c) => needsRole(c, role));
  const others = cases.filter((c) => !needsRole(c, role));
  const shown = stage ? cases.filter((c) => stageOf(c) === stage.id) : [];

  return (
    <div className="mx-auto max-w-[1480px] px-5 py-7 md:px-8 md:py-8">
      <Follow on={cases.some((c) => c.status === "working")} />
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[30px] leading-tight font-medium tracking-[-0.035em]">
          {PEOPLE[role].name.split(" ")[0]}, {mine.length === 0 ? "nothing needs you right now" : <><span className="text-person-ink">{mine.length} {mine.length === 1 ? "file" : "files"}</span> {mine.length === 1 ? "needs" : "need"} you</>}
        </h1>
        <Link href="/inbox/new" className={cn(buttonVariants({ variant: "outline" }), "h-9 border-input bg-white px-3.5 shadow-press")}><Plus />Send a submission</Link>
      </header>

      <section className="mb-8 overflow-hidden rounded-xl bg-white shadow-lift" aria-label="Where files are">
        <div className="flex h-1.5 gap-0.5" aria-hidden="true">{STAGES.map((s) => { const n = cases.filter((c) => stageOf(c) === s.id).length; return n ? <span key={s.id} className={LOOK[s.id].bar} style={{ flexGrow: n }} /> : null; })}</div>
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {STAGES.map((s) => {
            const files = cases.filter((c) => stageOf(c) === s.id);
            const { icon: Icon, tile } = LOOK[s.id];
            const on = stage?.id === s.id;
            return (
              <Link key={s.id} href={on ? "/work" : `/work?stage=${s.id}`} aria-current={on ? "true" : undefined} scroll={false}
                className={cn("flex items-center gap-4 border-r border-b px-5 py-4 transition-colors last:border-r-0 hover:bg-sky/35 focus-visible:bg-sky/35 focus-visible:outline-none lg:border-b-0", on && "bg-sky/60")}>
                <span className={cn("hidden size-11 shrink-0 place-items-center rounded-[10px] sm:grid", tile)} aria-hidden="true"><Icon className="size-5" strokeWidth={1.75} /></span>
                <span className="min-w-0">
                  <span className="flex items-baseline gap-2"><span className="text-[26px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{files.length}</span><span className="text-[13px] text-soft tabular-nums">{files.length ? money(files.reduce((n, c) => n + c.data.tiv, 0)) : ""}</span></span>
                  <span className="mt-1.5 block truncate text-sm">{s.name}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {stage ? (
        <section>
          <div className="mb-3 flex items-center gap-3"><h2 className="text-lg font-medium tracking-[-0.02em]">{stage.name}</h2><Link href="/work" className={buttonVariants({ variant: "ghost", size: "sm", className: "text-soft" })}><X />Show all</Link></div>
          {shown.length ? <FileTable files={shown} role={role} /> : <Empty>No files are here right now.</Empty>}
        </section>
      ) : (
        <div className="space-y-9">
          <section>
            <h2 className="mb-3 flex items-center gap-2.5 text-lg font-medium tracking-[-0.02em]"><span className="size-2 rounded-full bg-person" aria-hidden="true" />Needs you</h2>
            {mine.length ? <FileTable files={mine} role={role} mine /> : <Empty>{EMPTY[role]}</Empty>}
          </section>
          {others.length ? <section><h2 className="mb-3 text-lg font-medium tracking-[-0.02em]">With other people</h2><FileTable files={others} role={role} /></section> : null}
        </div>
      )}
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="flex items-center gap-3 rounded-xl border border-dashed border-input px-5 py-6 text-soft"><CircleCheck className="size-5 text-quote" strokeWidth={1.75} aria-hidden="true" />{children}</p>
);

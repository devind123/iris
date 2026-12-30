import { CircleCheck, ClipboardList, Scale, Send, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Follow } from "@/components/shell/follow";
import { buttonVariants } from "@/components/ui/button";
import { Tile, type Hue } from "@/components/ui/tile";
import { FileTable } from "@/components/work/file-table";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { needsRole, STAGES, stageOf, type Stage } from "@/lib/work";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "My work" };

const STAGE_LOOK: Record<Stage, { icon: LucideIcon; hue: Hue }> = {
  assistant: { icon: ClipboardList, hue: "orange" },
  broker: { icon: Send, hue: "cyan" },
  underwriter: { icon: Scale, hue: "violet" },
  decided: { icon: CircleCheck, hue: "lime" },
};

const EMPTY: Record<Role, string> = {
  assistant: "No requests or checks are waiting. New ones appear here as submissions arrive.",
  underwriter: "No files are ready for you. The list below shows what is on its way.",
  senior: "Nothing between $10M and $50M is waiting, and nobody has referred a file to you.",
  cuo: "Nothing above $50M is waiting, and nobody has referred a file to you.",
  compliance: "You have nothing to act on. Open any file below to read its full record.",
};

export default async function WorkPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const [{ store, workspace, role }, query] = await Promise.all([session(), searchParams]);
  const cases = await store.listCases(workspace);
  const stage = STAGES.find((s) => s.id === query.stage);
  const mine = cases.filter((c) => needsRole(c, role));
  const others = cases.filter((c) => !needsRole(c, role));
  const shown = stage ? cases.filter((c) => stageOf(c) === stage.id) : [];

  return (
    <div className="relative isolate">
    <div className="glow absolute inset-x-0 top-0 -z-10 h-[340px]" aria-hidden="true" />
    <div className="mx-auto max-w-[1360px] px-5 py-8 md:px-10 md:py-10">
      <Follow on={cases.some((c) => c.status === "working")} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">{mine.length === 0 ? "Nothing needs you right now" : `${mine.length} ${mine.length === 1 ? "file needs" : "files need"} you`}</h1>
        <Link href="/inbox/new" className={cn(buttonVariants({ variant: "outline" }), "h-9 px-3.5 md:hidden")}>Send a submission</Link>
      </header>

      <nav className="mt-7 mb-8 grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Filter by who has the file">
        {STAGES.map((s) => {
          const on = stage?.id === s.id;
          return (
            <Link key={s.id} href={on ? "/work" : `/work?stage=${s.id}`} scroll={false} aria-current={on ? "true" : undefined}
              className={cn("flex items-center gap-3 rounded-xl bg-white p-3.5 shadow-lift transition-shadow hover:shadow-[0_0_0_1px_#d6d3cc,0_4px_14px_#22211f12] focus-visible:outline-2 focus-visible:outline-brand", on && "shadow-[0_0_0_1.5px_var(--brand)] hover:shadow-[0_0_0_1.5px_var(--brand)]")}>
              <Tile icon={STAGE_LOOK[s.id].icon} hue={STAGE_LOOK[s.id].hue} />
              <span className="min-w-0"><span className="block text-[20px] leading-6 font-semibold tracking-[-0.02em] tabular-nums">{cases.filter((c) => stageOf(c) === s.id).length}</span><span className="block text-[13px] leading-5 text-soft">{s.name}</span></span>
            </Link>
          );
        })}
      </nav>

      {stage ? (
        <section>
          <div className="mb-3 flex items-baseline justify-between"><h2 className="text-[17px] font-semibold tracking-[-0.015em]">{stage.name}</h2><Link href="/work" scroll={false} className="text-sm text-brand hover:underline">Show all files</Link></div>
          {shown.length ? <FileTable files={shown} role={role} /> : <p className="text-soft">No files are here right now.</p>}
        </section>
      ) : (
        <div className="space-y-10">
          {mine.length ? <FileTable files={mine} role={role} mine /> : <p className="max-w-[56ch] text-soft">{EMPTY[role]}</p>}
          {others.length ? <section><h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em]">Everything else</h2><FileTable files={others} role={role} /></section> : null}
        </div>
      )}
    </div>
    </div>
  );
}

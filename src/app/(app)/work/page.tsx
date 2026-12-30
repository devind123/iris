import type { Metadata } from "next";
import Link from "next/link";
import { Follow } from "@/components/shell/follow";
import { buttonVariants } from "@/components/ui/button";
import { FileTable } from "@/components/work/file-table";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { needsRole, STAGES, stageOf } from "@/lib/work";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "My work" };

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
  const filters = [{ id: null, name: "All files", count: cases.length }, ...STAGES.map((s) => ({ id: s.id, name: s.name, count: cases.filter((c) => stageOf(c) === s.id).length }))];

  return (
    <div className="mx-auto max-w-[1360px] px-5 py-8 md:px-10 md:py-10">
      <Follow on={cases.some((c) => c.status === "working")} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[34px] leading-[1.08] tracking-[-0.035em]">{mine.length === 0 ? "Nothing needs you right now" : `${mine.length} ${mine.length === 1 ? "file needs" : "files need"} you`}</h1>
        <Link href="/inbox/new" className={cn(buttonVariants({ variant: "outline" }), "h-9 px-3.5")}>Send a submission</Link>
      </header>

      <nav className="mt-6 mb-7 flex gap-6 overflow-x-auto border-b" aria-label="Filter by who has the file">
        {filters.map((f) => {
          const on = (stage?.id ?? null) === f.id;
          return (
            <Link key={f.name} href={f.id ? `/work?stage=${f.id}` : "/work"} scroll={false} aria-current={on ? "page" : undefined}
              className={cn("flex h-10 shrink-0 items-center gap-2 border-b border-transparent text-sm text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy", on && "border-navy text-ink")}>
              {f.name}<span className="text-[13px] text-soft tabular-nums">{f.count}</span>
            </Link>
          );
        })}
      </nav>

      {stage ? (shown.length ? <FileTable files={shown} role={role} /> : <p className="text-soft">No files are here right now.</p>) : (
        <div className="space-y-10">
          {mine.length ? <FileTable files={mine} role={role} mine /> : <p className="max-w-[56ch] text-soft">{EMPTY[role]}</p>}
          {others.length ? <section><h2 className="mb-3 text-lg tracking-[-0.02em]">Everything else</h2><FileTable files={others} role={role} /></section> : null}
        </div>
      )}
    </div>
  );
}

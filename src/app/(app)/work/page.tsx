import { Hourglass, MailCheck, Timer, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Follow } from "@/components/shell/follow";
import { buttonVariants } from "@/components/ui/button";
import { Tile, type Hue } from "@/components/ui/tile";
import { FileTable } from "@/components/work/file-table";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { needsRole, summarise } from "@/lib/work";
import { workingTime } from "@/lib/working-time";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "My work" };

const EMPTY: Record<Role, string> = {
  assistant: "No requests or checks are waiting. New ones appear here as submissions arrive.",
  underwriter: "No files are ready for you. The list below shows what is on its way.",
  senior: "Nothing between $10M and $50M is waiting, and nobody has referred a file to you.",
  cuo: "Nothing above $50M is waiting, and nobody has referred a file to you.",
  compliance: "You have nothing to act on. Open any file below to read its full record.",
};

export default async function WorkPage() {
  const { store, workspace, role } = await session();
  const cases = await store.listCases(workspace);
  const mine = cases.filter((c) => needsRole(c, role));
  const others = cases.filter((c) => !needsRole(c, role));
  const sum = summarise(cases);

  return (
    <div className="relative isolate">
    <div className="glow absolute inset-x-0 top-0 -z-10 h-[340px]" aria-hidden="true" />
    <div className="mx-auto max-w-[1360px] px-5 py-8 md:px-10 md:py-10">
      <Follow on={cases.some((c) => c.status === "working")} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">{mine.length === 0 ? "Nothing needs you right now" : `${mine.length} ${mine.length === 1 ? "file needs" : "files need"} you`}</h1>
        <Link href="/inbox/new" className={cn(buttonVariants({ variant: "outline" }), "h-9 px-3.5 md:hidden")}>Send a submission</Link>
      </header>

      <dl className="mt-7 mb-8 grid gap-3 md:grid-cols-3">
        <Stat icon={Timer} hue="cyan" name="Median time to decision" value={sum.medianDecision === null ? "None yet" : workingTime(sum.medianDecision)}
          note={sum.decided ? `${sum.decided} decided, in working hours` : "Starts with your first decision"} />
        <Stat icon={Hourglass} hue="violet" name="Oldest waiting file" value={sum.oldest ? workingTime(sum.oldestHours) : "None"} note={sum.oldest ? sum.oldest.data.insured : "Nothing is waiting"} />
        <Stat icon={MailCheck} hue="lime" name="Broker waits avoided" value={String(sum.avoided.length)}
          note={sum.avoided.length === 1 ? sum.avoided[0].data.insured : sum.avoided.length ? "Their gaps can't change the outcome" : "No harmless gaps right now"} />
      </dl>

      <div className="space-y-10">
        {mine.length ? <FileTable files={mine} role={role} mine /> : <p className="max-w-[56ch] text-soft">{EMPTY[role]}</p>}
        {others.length ? <section><h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em]">Everything else</h2><FileTable files={others} role={role} /></section> : null}
      </div>
    </div>
    </div>
  );
}

function Stat({ icon, hue, name, value, note }: { icon: LucideIcon; hue: Hue; name: string; value: string; note: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3.5 rounded-xl bg-white p-4 shadow-lift">
      <Tile icon={icon} hue={hue} />
      <div className="flex min-w-0 flex-col">
        <dt className="text-[13px] leading-5 text-soft">{name}</dt>
        <dd className="text-[20px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">{value}</dd>
        <dd className="truncate text-[13px] leading-5 text-soft">{note}</dd>
      </div>
    </div>
  );
}

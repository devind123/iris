import type { Metadata } from "next";
import Link from "next/link";
import { Follow } from "@/components/shell/follow";
import { buttonVariants } from "@/components/ui/button";
import { FileTable } from "@/components/work/file-table";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { needsRole } from "@/lib/work";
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

  return (
    <div className="relative isolate">
    <div className="glow absolute inset-x-0 top-0 -z-10 h-[150px]" aria-hidden="true" />
    <div className="mx-auto max-w-[1360px] px-5 pt-8 pb-16 md:px-8 md:pt-10 md:pb-20 min-[90rem]:px-10">
      <Follow on={cases.some((c) => c.status === "working")} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">{mine.length === 0 ? "Nothing needs you right now" : `${mine.length} ${mine.length === 1 ? "file needs" : "files need"} you`}</h1>
        <Link href="/inbox/new" className={cn(buttonVariants({ variant: "outline" }), "h-9 px-3.5 md:hidden")}>Send a submission</Link>
      </header>

      <div className="stagger mt-7 space-y-10">
        {mine.length ? <FileTable files={mine} role={role} mine /> : <p className="max-w-[56ch] text-soft">{EMPTY[role]}</p>}
        {others.length ? <section><h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em]">Everything else</h2><FileTable files={others} role={role} /></section> : null}
      </div>
    </div>
    </div>
  );
}

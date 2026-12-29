import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Follow } from "@/components/shell/follow";
import { day, elapsed, money } from "@/lib/format";
import type { Case, Role } from "@/lib/types";
import { needsRole, reasonFor } from "@/lib/work";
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
    <div className="mx-auto max-w-[1080px] px-5 py-8 md:px-10 md:py-12">
      <header className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[34px] leading-[1.08] tracking-[-0.035em]">
          {mine.length === 0 ? "Nothing needs you right now" : `${mine.length} ${mine.length === 1 ? "file needs" : "files need"} you`}
        </h1>
        <Follow on={cases.some((c) => c.status === "working")} />
      </header>
      {mine.length ? <FileList files={mine} role={role} mine /> : <p className="max-w-[52ch] text-soft">{EMPTY[role]}</p>}
      {others.length ? (
        <section className="mt-14">
          <h2 className="mb-3 text-lg tracking-[-0.02em]">Everything else</h2>
          <FileList files={others} role={role} />
        </section>
      ) : null}
    </div>
  );
}

function FileList({ files, role, mine = false }: { files: Case[]; role: Role; mine?: boolean }) {
  const tabFor = (file: Case) => (role === "compliance" ? "?tab=record" : mine && role === "assistant" && file.data.draft && !file.data.tasks.length ? "?tab=emails" : "");
  return (
    <ul className="overflow-hidden rounded-xl bg-white shadow-lift">
      {files.map((file) => {
        const { why, next } = reasonFor(file, role);
        return (
          <li key={file.id} className="border-b last:border-b-0">
            <Link href={`/cases/${file.id}${tabFor(file)}`} className="group grid gap-x-6 gap-y-2 px-5 py-4 transition-colors hover:bg-paper focus-visible:bg-paper focus-visible:outline-none md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_130px] md:items-center">
              <span className="min-w-0">
                <span className="block truncate text-[17px] tracking-[-0.015em]">{file.data.insured}</span>
                <span className="figure text-soft">{file.data.assessment ? money(file.data.tiv) : "Not read yet"}{file.data.startDate ? `, starts ${day(file.data.startDate)}` : ""}</span>
              </span>
              <span className="text-sm">
                <span className="flex items-baseline gap-2">
                  {mine ? <span className="size-2 shrink-0 translate-y-[-1px] rounded-full bg-person" aria-hidden="true" /> : null}
                  {next}
                </span>
                <span className="block text-soft">{why}</span>
              </span>
              <span className="flex items-center gap-4 md:justify-end">
                <span className="figure text-soft">{elapsed(file.receivedAt)}<span className="sr-only"> since it arrived</span></span>
                <ArrowRight className="size-4 text-soft transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

import { ArrowRight, CircleCheck, CirclePause, Hourglass, LoaderCircle, Paperclip, Plus, RotateCcw, Scale, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RunLive } from "@/components/inbox/run-live";
import { Follow } from "@/components/shell/follow";
import { RunTag } from "@/components/shell/run-tag";
import { buttonVariants } from "@/components/ui/button";
import { FileChip } from "@/components/ui/file-chip";
import { IconTile } from "@/components/ui/icon-tile";
import { Tag, type Tone } from "@/components/ui/tag";
import { time } from "@/lib/format";
import { businessIcon } from "@/lib/icons";
import type { CaseStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "Inbox" };

const STATUS: Record<CaseStatus, { text: string; tone: Tone; icon: LucideIcon }> = {
  working: { text: "Being read", tone: "plain", icon: LoaderCircle },
  failed: { text: "Needs another try", tone: "person", icon: RotateCcw },
  blocked: { text: "With an assistant", tone: "person", icon: CirclePause },
  waiting_broker: { text: "Waiting for broker", tone: "plain", icon: Hourglass },
  ready: { text: "With an underwriter", tone: "refer", icon: Scale },
  decided: { text: "Decided", tone: "quote", icon: CircleCheck },
};

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ store, workspace }, { m }] = await Promise.all([session(), searchParams]);
  const [messages, cases] = await Promise.all([store.listInbox(workspace), store.listCases(workspace)]);
  const files = new Map(cases.map((c) => [c.id, c]));
  const open = messages.find((x) => x.id === m) ?? messages[0];
  const file = open && files.get(open.caseId);

  return (
    <div className="lg:grid lg:h-full lg:grid-cols-[minmax(340px,420px)_minmax(0,1fr)]">
      <Follow on={cases.some((c) => c.status === "working")} />
      <section className="border-b lg:overflow-y-auto lg:border-r lg:border-b-0" aria-label="Emails">
        <header className="px-5 pt-7 pb-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-[28px] font-medium tracking-[-0.035em]">Inbox</h1>
            <Link href="/inbox/new" className={cn(buttonVariants({ variant: "outline" }), "h-9 px-3")}><Plus />Send your own</Link>
          </div>
          <p className="mt-1 text-sm text-soft">A stand-in for submissions@tarnfield.example</p>
        </header>
        <ul className="border-t">
          {messages.map((x) => {
            const status = files.get(x.caseId)?.status;
            return (
              <li key={x.id} className="border-b">
                <Link href={`/inbox?m=${x.id}`} scroll={false} aria-current={x.id === open?.id ? "true" : undefined}
                  className={cn("flex gap-3.5 px-5 py-4 transition-colors hover:bg-sky/35 focus-visible:bg-sky/35 focus-visible:outline-none", x.id === open?.id && "bg-white shadow-[inset_3px_0_0_var(--navy)]")}>
                  <IconTile icon={businessIcon(files.get(x.caseId)?.data.business ?? null)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3"><span className="truncate text-[15px] font-medium">{x.sender.split(", ").at(-1)}</span><span className="shrink-0 text-xs text-soft tabular-nums">{time(x.at)}</span></span>
                    <span className="block truncate text-sm text-ink/80">{x.subject}</span>
                    <span className="mt-2 flex items-center justify-between">
                      {status ? <Tag tone={STATUS[status].tone} icon={STATUS[status].icon}>{STATUS[status].text}</Tag> : null}
                      <span className="flex items-center gap-1 text-[13px] text-soft tabular-nums"><Paperclip className="size-3.5" aria-hidden="true" />{x.attachments.length}<span className="sr-only"> attachments</span></span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      {open && file ? (
        <article className="px-5 py-8 lg:overflow-y-auto lg:px-10 lg:py-9">
          <div className="mx-auto max-w-[760px]">
            <h2 className="text-[26px] leading-tight font-medium tracking-[-0.03em] text-balance">{open.subject}</h2>
            <div className="mt-5 flex items-center gap-3.5 border-b pb-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f0e8df] text-[13px] font-semibold text-[#6b4f33]" aria-hidden="true">{open.sender.split(/[ ,]+/).slice(0, 2).map((w) => w[0]).join("")}</span>
              <span className="min-w-0 flex-1 leading-tight"><span className="block text-[15px] font-medium">{open.sender}</span><span className="mt-0.5 block text-[13px] text-soft">to {open.recipient}</span></span>
              <time className="text-[13px] text-soft tabular-nums">{time(open.at)} ET</time>
            </div>
            <p className="mt-6 leading-relaxed whitespace-pre-line">{open.body}</p>
            <ul className="mt-7 flex flex-wrap gap-2">{open.attachments.map((name) => <FileChip key={name} name={name} />)}</ul>
            <div className="mt-9 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-lift">
              <span className="flex items-center gap-4"><IconTile icon={businessIcon(file.data.business)} size="md" /><span><span className="block text-[17px] font-medium tracking-[-0.015em]">{file.data.insured}</span><span className="mt-1.5 flex flex-wrap gap-2"><Tag tone={STATUS[file.status].tone} icon={STATUS[file.status].icon}>{STATUS[file.status].text}</Tag><RunTag run={file.data.run} /></span></span></span>
              <Link href={`/cases/${file.id}`} className={cn(buttonVariants(), "h-10 bg-navy px-4 hover:bg-[#0a4f94]")}>Open the case <ArrowRight /></Link>
            </div>
            {file.data.sampleId && file.data.run.mode === "recorded" ? <RunLive sample={file.data.sampleId} /> : null}
          </div>
        </article>
      ) : <p className="p-12 text-soft">No emails yet. New submissions appear here as they arrive.</p>}
    </div>
  );
}

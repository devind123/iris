import { Check, CirclePause, FileSpreadsheet, FileText, Hourglass, LoaderCircle, Paperclip, RotateCcw, UserRound, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RunLive } from "@/components/inbox/run-live";
import { Follow } from "@/components/shell/follow";
import { RunTag } from "@/components/shell/run-tag";
import { buttonVariants } from "@/components/ui/button";
import { Tag, type Tone } from "@/components/ui/tag";
import { Tile } from "@/components/ui/tile";
import { businessLook } from "@/lib/business-icon";
import { time } from "@/lib/format";
import type { CaseStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "Inbox" };

const STATUS: Record<CaseStatus, { text: string; tone: Tone; icon: LucideIcon }> = {
  working: { text: "Being read", tone: "plain", icon: LoaderCircle },
  failed: { text: "Needs another try", tone: "person", icon: RotateCcw },
  blocked: { text: "With an assistant", tone: "person", icon: CirclePause },
  waiting_broker: { text: "Waiting for broker", tone: "plain", icon: Hourglass },
  ready: { text: "With an underwriter", tone: "refer", icon: UserRound },
  decided: { text: "Decided", tone: "quote", icon: Check },
};

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ store, workspace }, { m }] = await Promise.all([session(), searchParams]);
  const [messages, cases] = await Promise.all([store.listInbox(workspace), store.listCases(workspace)]);
  const files = new Map(cases.map((c) => [c.id, c]));
  const open = messages.find((x) => x.id === m) ?? messages[0];
  const file = open && files.get(open.caseId);

  return (
    <div className="lg:grid lg:h-dvh lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
      <Follow on={cases.some((c) => c.status === "working")} />
      <section className="relative border-b lg:overflow-y-auto lg:border-r lg:border-b-0" aria-label="Emails">
        <header className="px-5 pt-8 pb-5">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em]">Inbox</h1>
            <Link href="/inbox/new" className={buttonVariants({ variant: "outline" })}>Send your own</Link>
          </div>
          <p className="mt-1 text-sm text-soft">submissions@tarnfield.example</p>
        </header>
        <ul className="stagger border-t">
          {messages.map((x) => {
            const status = files.get(x.caseId)?.status;
            return (
              <li key={x.id} className="border-b">
                <Link href={`/inbox?m=${x.id}`} scroll={false} aria-current={x.id === open?.id ? "true" : undefined}
                  className={cn("group flex gap-3.5 px-5 py-3.5 transition-colors hover:bg-paper focus-visible:bg-paper focus-visible:outline-none", x.id === open?.id && "bg-brand-tint shadow-[inset_2px_0_0_var(--brand)] hover:bg-brand-tint")}>
                  <Tile {...businessLook(files.get(x.caseId)?.data.business ?? null)} className="mt-0.5" />
                  <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-3 text-[13px] text-soft"><span className="truncate">{x.sender}</span><span className="figure shrink-0">{time(x.at)}</span></span>
                  <span className="mt-0.5 block truncate font-medium tracking-[-0.01em]">{x.subject}</span>
                  <span className="mt-2 flex items-center justify-between text-[13px] text-soft">
                    {status ? <Tag tone={STATUS[status].tone} icon={STATUS[status].icon}>{STATUS[status].text}</Tag> : <span />}
                    <span className="flex items-center gap-1"><Paperclip className="size-3.5" />{x.attachments.length}<span className="sr-only"> attachments</span></span>
                  </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      {open && file ? (
        <article key={open.id} className="stagger relative space-y-3 bg-paper p-3 lg:overflow-y-auto lg:p-4">
          <div className="overflow-hidden rounded-xl bg-white shadow-lift">
            <h2 className="px-5 py-4 text-[20px] leading-snug font-semibold tracking-[-0.02em] lg:px-6">{open.subject}</h2>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t px-5 py-3.5 lg:px-6">
              <span className="flex items-center gap-3">
                <Tile {...businessLook(file.data.business)} />
                <span><span className="mb-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-medium">{file.data.insured}<RunTag run={file.data.run} /></span><Tag tone={STATUS[file.status].tone} icon={STATUS[file.status].icon}>{STATUS[file.status].text}</Tag></span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                {file.data.sampleId && file.data.run.mode === "recorded" ? <RunLive key={open.id} sample={file.data.sampleId} /> : null}
                <Link href={`/cases/${file.id}`} className={buttonVariants({ size: "lg", className: "px-4" })}>Open the case</Link>
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-white px-5 py-5 shadow-lift lg:px-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#ebe4ff] text-sm font-medium text-[#6d28d9]" aria-hidden="true">{open.sender.split(" ").slice(0, 2).map((w) => w[0]).join("")}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4"><p className="font-medium">{open.sender}</p><p className="figure text-[13px] text-soft">{time(open.at)} ET</p></div>
                <p className="truncate text-[13px] text-soft">{file.data.broker.email} to {open.recipient}</p>
              </div>
            </div>
            {open.attachments.length ? (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Attachments">
                {open.attachments.map((name) => {
                  const sheet = name.endsWith(".xlsx");
                  const Icon = sheet ? FileSpreadsheet : FileText;
                  return <li key={name} className="flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm"><Icon className={cn("size-4", sheet ? "text-[#047857]" : "text-[#c2410c]")} strokeWidth={1.75} aria-hidden="true" />{name}</li>;
                })}
              </ul>
            ) : null}
            <div className="mt-5 border-t pt-5"><p className="max-w-[80ch] leading-relaxed whitespace-pre-line">{open.body}</p></div>
          </div>
        </article>
      ) : <p className="p-12 text-soft">No emails yet. New submissions appear here as they arrive.</p>}
    </div>
  );
}

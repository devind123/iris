import { ArrowRight, Paperclip } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SampleTag } from "@/components/shell/sample-tag";
import { buttonVariants } from "@/components/ui/button";
import { time } from "@/lib/format";
import type { CaseStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "Inbox" };

const STATUS: Record<CaseStatus, string> = {
  blocked: "Request to approve",
  waiting_broker: "Waiting for broker",
  ready: "With an underwriter",
  decided: "Decided",
};

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ store, workspace }, { m }] = await Promise.all([session(), searchParams]);
  const [messages, cases] = await Promise.all([store.listInbox(workspace), store.listCases(workspace)]);
  const files = new Map(cases.map((c) => [c.id, c]));
  const open = messages.find((x) => x.id === m) ?? messages[0];
  const file = open && files.get(open.caseId);

  return (
    <div className="lg:grid lg:h-dvh lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
      <section className="border-b lg:overflow-y-auto lg:border-r lg:border-b-0" aria-label="Emails">
        <header className="px-5 pt-8 pb-5">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-[26px] tracking-[-0.03em]">Inbox</h1>
            <SampleTag />
          </div>
          <p className="mt-1 text-sm text-soft">A stand-in for submissions@tarnfield.example</p>
        </header>
        <ul className="border-t">
          {messages.map((x) => {
            const status = files.get(x.caseId)?.status;
            return (
              <li key={x.id} className="border-b">
                <Link href={`/inbox?m=${x.id}`} scroll={false} aria-current={x.id === open?.id ? "true" : undefined}
                  className={cn("block px-5 py-3.5 transition-colors hover:bg-white focus-visible:bg-white focus-visible:outline-none", x.id === open?.id && "bg-white shadow-[inset_2px_0_0_var(--navy)]")}>
                  <span className="flex justify-between gap-3 text-[13px] text-soft"><span className="truncate">{x.sender}</span><span className="figure shrink-0">{time(x.at)}</span></span>
                  <span className="mt-0.5 block truncate">{x.subject}</span>
                  <span className="mt-1 flex justify-between text-[13px] text-soft">
                    <span>{status ? STATUS[status] : null}</span>
                    <span className="flex items-center gap-1"><Paperclip className="size-3.5" />{x.attachments.length}<span className="sr-only"> attachments</span></span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      {open && file ? (
        <article className="px-5 py-8 lg:overflow-y-auto lg:px-12 lg:py-12">
          <div className="mx-auto max-w-[680px]">
            <h2 className="text-[28px] leading-tight tracking-[-0.03em] text-balance">{open.subject}</h2>
            <p className="mt-3 text-sm text-soft">From {open.sender}, {time(open.at)} ET</p>
            <p className="mt-8 leading-relaxed whitespace-pre-line">{open.body}</p>
            <ul className="mt-8 flex flex-wrap gap-2">
              {open.attachments.map((name) => (
                <li key={name} className="flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm"><Paperclip className="size-3.5 text-soft" />{name}</li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-lift">
              <span><span className="block">{file.data.insured}</span><span className="text-sm text-soft">{STATUS[file.status]}</span></span>
              <Link href={`/cases/${file.id}`} className={buttonVariants({ size: "lg", className: "px-4" })}>Open the case <ArrowRight /></Link>
            </div>
          </div>
        </article>
      ) : <p className="p-12 text-soft">No emails yet. New submissions appear here as they arrive.</p>}
    </div>
  );
}

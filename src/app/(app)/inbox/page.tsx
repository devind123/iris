import { ArrowRight, Paperclip, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RunLive } from "@/components/inbox/run-live";
import { Follow } from "@/components/shell/follow";
import { MarkRead } from "@/components/shell/mark-read";
import { buttonVariants } from "@/components/ui/button";
import { FileTile, fileKind } from "@/components/ui/file-tile";
import { Assignee, Initials } from "@/components/ui/person";
import { Slide } from "@/components/ui/slide";
import { About } from "@/components/ui/tip";
import { time } from "@/lib/format";
import type { Case } from "@/lib/types";
import { cn } from "@/lib/utils";
import { assigneeOf } from "@/lib/work";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "Inbox" };

const split = (sender: string) => { const [name, ...firm] = sender.split(", "); return { name, firm: firm.join(", ") }; };
const noteFor = (file: Case) => (file.status === "working" ? "Iris is reading" : file.status === "waiting_broker" ? "waiting for broker" : file.status === "decided" ? "decided" : undefined);

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ store, workspace }, { m }] = await Promise.all([session(), searchParams]);
  const [messages, cases] = await Promise.all([store.listInbox(workspace), store.listCases(workspace)]);
  const files = new Map(cases.map((c) => [c.id, c]));
  const open = messages.find((x) => x.id === m) ?? messages[0];
  const file = open && files.get(open.caseId);
  const fresh = messages.filter((x) => !x.read).length;

  return (
    <div className="lg:grid lg:h-dvh lg:grid-cols-[minmax(330px,400px)_minmax(0,1fr)]">
      <Follow on={cases.some((c) => c.status === "working")} />
      {/* The first email is only shown, not opened, so it stays new until someone picks it. */}
      {m && open && !open.read ? <MarkRead message={open.id} /> : null}
      <section className="relative border-b lg:overflow-y-auto lg:border-r lg:border-b-0" aria-label="Emails">
        <header className="sticky top-0 z-10 flex h-[72px] items-center justify-between gap-3 border-b bg-white px-5">
          <div>
            <h1 className="flex items-baseline gap-2 text-lg leading-6 font-semibold tracking-[-0.02em]">Inbox{fresh ? <span className="text-[13px] font-medium tracking-normal text-brand">{fresh} new</span> : null}</h1>
            <p className="flex items-center gap-1 text-[13px] text-soft">submissions@tarnfield.example <About about="this address">A placeholder for the demo, so it can&apos;t receive real email. Use New to add a submission yourself.</About></p>
          </div>
          <Link href="/inbox/new" className={buttonVariants({ variant: "outline" })} aria-label="New submission"><Plus />New</Link>
        </header>
        <ul className="stagger">
          {messages.map((x) => {
            const on = x.id === open?.id;
            const about = files.get(x.caseId);
            const { name, firm } = split(x.sender);
            return (
              <li key={x.id} className="border-b border-[#f1efec]">
                <Link href={`/inbox?m=${x.id}`} scroll={false} aria-current={on ? "true" : undefined}
                  className={cn("relative isolate flex gap-3 px-5 py-3.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand", !on && "hover:bg-paper")}>
                  {on ? <Slide id="email-here" className="bg-brand-tint shadow-[inset_3px_0_0_var(--brand)]" /> : null}
                  <Initials name={name} className="size-9 text-[13px]" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[15px]"><span className={x.read ? "font-medium" : "font-semibold"}>{name}</span>{firm ? <span className="ml-1.5 text-[13px] text-soft">{firm}</span> : null}</span>
                      <span className={cn("figure shrink-0", x.read ? "text-soft" : "font-medium text-brand")}>{time(x.at)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2 text-sm">
                      <span className={cn("min-w-0 flex-1 truncate", !x.read && "font-medium")}>{x.subject}</span>
                      {x.read ? null : <span className="rounded-full bg-brand px-1.5 text-[11px] leading-[18px] font-semibold text-white">New</span>}
                    </span>
                    <span className="mt-1.5 flex items-center justify-between gap-3 text-[13px] text-soft">
                      {about ? <Assignee name={assigneeOf(about)?.name ?? null} note={noteFor(about)} /> : <span />}
                      {x.attachments.length ? <span className="flex shrink-0 items-center gap-1 tabular-nums"><Paperclip className="size-3.5" aria-hidden="true" />{x.attachments.length}<span className="sr-only"> attachments</span></span> : null}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      {open && file ? <Email key={open.id} message={open} file={file} /> : <p className="p-12 text-soft">No emails yet. New submissions appear here as they arrive.</p>}
    </div>
  );
}

function Email({ message, file }: { message: { sender: string; recipient: string; subject: string; body: string; attachments: string[]; at: Date }; file: Case }) {
  const { name, firm } = split(message.sender);
  const person = assigneeOf(file);
  return (
    <article className="lg:overflow-y-auto">
      <div className="z-10 flex min-h-[72px] flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b bg-white px-5 py-3 lg:sticky lg:top-0 lg:px-8">
        <div className="flex items-center gap-2.5 text-sm">
          {person ? <><Initials name={person.name} className="size-8 bg-secondary text-xs text-ink" /><p className="leading-tight"><span className="block font-medium">{person.name}</span><span className="block text-[13px] text-soft">{person.title}{file.status === "decided" ? ", decided" : ""}</span></p></>
            : <Assignee name={null} note={noteFor(file)} />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {file.data.sampleId && file.data.run.mode === "recorded" ? <RunLive sample={file.data.sampleId} /> : null}
          <Link href={`/cases/${file.id}`} className={buttonVariants({ size: "lg", className: "px-4" })}>Open the case<ArrowRight /></Link>
        </div>
      </div>
      <div className="stagger max-w-[880px] px-5 py-7 lg:px-8">
        <h2 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">{message.subject}</h2>
        <div className="mt-5 flex items-center gap-3 border-b pb-5">
          <Initials name={name} />
          <div className="min-w-0 flex-1 text-sm">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span><span className="text-[15px] font-semibold">{name}</span> <span className="ml-1 text-soft">{file.data.broker.email}</span></span><span className="figure text-soft">{time(message.at)} ET</span></p>
            <p className="mt-0.5 truncate text-soft">{firm ? `${firm}, to ` : "To "}{message.recipient}</p>
          </div>
        </div>
        <p className="mt-6 max-w-[72ch] leading-relaxed whitespace-pre-line">{message.body}</p>
        {message.attachments.length ? (
          <section className="mt-9">
            <h3 className="text-sm font-medium">{message.attachments.length} {message.attachments.length === 1 ? "attachment" : "attachments"}</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {message.attachments.map((a) => {
                const doc = file.data.documents.find((d) => d.name === a);
                const inside = <><FileTile name={a} /><span className="min-w-0"><span className="block truncate text-[15px] font-medium">{a.replace(/\.\w+$/, "")}</span><span className="block text-[13px] text-soft">{fileKind(a)}</span></span></>;
                const look = "flex items-center gap-3 rounded-xl p-3 shadow-lift";
                return <li key={a}>{doc ? <Link href={`/cases/${file.id}?doc=${doc.id}`} prefetch={false} className={cn(look, "transition-shadow hover:shadow-[0_0_0_1px_var(--input),0_6px_16px_#22211f14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand")}>{inside}</Link> : <span className={look}>{inside}</span>}</li>;
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </article>
  );
}

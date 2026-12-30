"use client";

import { ArrowDownLeft, ArrowRight, ArrowUpRight, Link2, PenLine, Send } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { sendRequest, switchRole } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { FileChip } from "@/components/ui/file-chip";
import { Tag } from "@/components/ui/tag";
import { Textarea } from "@/components/ui/textarea";
import { PEOPLE } from "@/lib/people";
import type { Draft, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile, ThreadItem } from "./case-view";

export function Emails({ file, role, thread }: { file: CaseFile; role: Role; thread: ThreadItem[] }) {
  return (
    <div className="space-y-5 pb-16">
      {thread.map((m) => {
        const out = m.direction === "out";
        return (
          <article key={m.id} className="overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_var(--line)]">
            <header className="flex items-center gap-3.5 border-b bg-muted/60 px-5 py-3.5">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-semibold", out ? "bg-navy text-white" : "bg-[#f0e8df] text-[#6b4f33]")} aria-hidden="true">{m.sender.split(/[ ,]+/).slice(0, 2).map((w) => w[0]).join("")}</span>
              <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-[15px] font-medium">{m.sender}</p><p className="mt-0.5 truncate text-[13px] text-soft">to {m.recipient}</p></div>
              <div className="flex shrink-0 flex-col items-end gap-1"><Tag tone={out ? "refer" : "plain"} icon={out ? ArrowUpRight : ArrowDownLeft}>{out ? "Sent" : "Received"}</Tag><time className="text-xs text-soft tabular-nums">{m.at}</time></div>
            </header>
            <div className="px-5 py-5">
              <h2 className="text-[17px] font-medium tracking-[-0.015em]">{m.subject}</h2>
              <p className="mt-3 max-w-[70ch] text-[15px] leading-relaxed whitespace-pre-line">{m.body}</p>
              {m.attachments.length ? <ul className="mt-5 flex flex-wrap gap-2">{m.attachments.map((name) => <FileChip key={name} name={name} />)}</ul> : null}
              {m.link ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-sky/60 px-4 py-3">
                  <p className="flex items-center gap-2 text-sm"><Link2 className="size-4 text-navy" strokeWidth={1.9} aria-hidden="true" />The email includes a private link to a short form.</p>
                  <a href={m.link} target="_blank" className={cn(buttonVariants(), "h-9 bg-navy px-3.5 hover:bg-[#0a4f94]")}>Open it as the broker<ArrowUpRight /></a>
                </div>
              ) : null}
            </div>
          </article>
        );
      })}
      {file.data.draft ? <DraftCard id={file.id} draft={file.data.draft} blocking={file.status === "blocked"} to={`${file.data.broker.contact}, ${file.data.broker.firm}`} role={role} /> : null}
    </div>
  );
}

function DraftCard({ id, draft, blocking, to, role }: { id: string; draft: Draft; blocking: boolean; to: string; role: Role }) {
  const [body, setBody] = useState(draft.body);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const field = useId();
  const mine = role === "assistant";

  const send = () => start(async () => {
    setError(null);
    const result = await sendRequest({ id, body });
    if ("error" in result) setError(result.error);
  });

  return (
    <form className="rounded-xl bg-white p-5 shadow-lift" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div className="flex flex-wrap items-center gap-2.5"><Tag tone="person" icon={PenLine}>Draft, not sent</Tag><span className="text-sm text-soft">{blocking ? "The file waits for this answer" : "The file isn't waiting for this answer"}</span></div>
      <p className="mt-3 text-sm text-soft">To {to}</p>
      <label htmlFor={field} className="mt-0.5 block text-[17px] font-medium tracking-[-0.015em]">{draft.subject}</label>
      <Textarea id={field} value={body} onChange={(e) => setBody(e.target.value)} readOnly={!mine} maxLength={5000} className="mt-3 min-h-60 bg-white text-base leading-relaxed" />
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {mine ? (
          <><Button type="submit" className="h-10 bg-navy px-4 hover:bg-[#0a4f94]" disabled={pending}><Send />{pending ? "Sending" : "Approve and send"}</Button><span className="text-sm text-soft">Goes to the stand-in outbox. No real email is sent.</span></>
        ) : (
          <><Button type="button" variant="outline" className="h-10 px-4" disabled={pending} onClick={() => start(() => switchRole("assistant"))}>View as {PEOPLE.assistant.name}<ArrowRight /></Button><span className="text-sm text-soft">An underwriting assistant approves this.</span></>
        )}
      </div>
    </form>
  );
}

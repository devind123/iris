"use client";

import { Paperclip, PenLine } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { sendRequest, switchRole } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PEOPLE } from "@/lib/people";
import type { Draft, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile, ThreadItem } from "./case-view";

export function Emails({ file, role, thread }: { file: CaseFile; role: Role; thread: ThreadItem[] }) {
  return (
    <ol className="stagger pb-16">
      {thread.map((m, i) => (
        <Step key={m.id} mark={<Face sender={m.sender} />} last={i === thread.length - 1 && !file.data.draft}>
          <article>
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm leading-5"><span><span className="font-medium">{m.sender}</span> <span className="text-soft">to {m.recipient}</span></span><span className="figure text-soft">{m.at}</span></header>
            <h2 className="mt-0.5 text-[17px] font-semibold tracking-[-0.015em]">{m.subject}</h2>
            <p className="mt-3 leading-relaxed whitespace-pre-line">{m.body}</p>
            {m.link ? <a href={m.link} target="_blank" className={buttonVariants({ variant: "outline", className: "mt-4" })}>Open it as the broker</a> : null}
            {m.attachments.length ? <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-soft" aria-label="Attachments">{m.attachments.map((a) => <li key={a} className="flex items-center gap-1.5"><Paperclip className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />{a}</li>)}</ul> : null}
          </article>
        </Step>
      ))}
      {file.data.draft ? (
        <Step last mark={<span className="grid size-9 place-items-center rounded-full bg-person-tint text-person-ink"><PenLine className="size-4" strokeWidth={1.75} aria-hidden="true" /></span>}>
          <DraftCard id={file.id} draft={file.data.draft} blocking={file.status === "blocked"} to={`${file.data.broker.contact}, ${file.data.broker.firm}`} role={role} />
        </Step>
      ) : null}
    </ol>
  );
}

/** One email in the conversation. A line runs down to the next one. */
function Step({ mark, last, children }: { mark: React.ReactNode; last: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("relative flex gap-3 sm:gap-4", !last && "pb-10")}>
      {last ? null : <span className="absolute top-11 bottom-2 left-[17.5px] w-px bg-input" aria-hidden="true" />}
      <span className="shrink-0">{mark}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

function Face({ sender }: { sender: string }) {
  const ours = sender.startsWith("Tarnfield");
  const initials = ours ? "T" : sender.split(",")[0].split(" ").map((w) => w[0]).slice(0, 2).join("");
  return <span className={cn("grid size-9 place-items-center rounded-full text-xs font-medium", ours ? "bg-ink text-white" : "bg-brand-tint text-brand")} aria-hidden="true">{initials}</span>;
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
    <form className="rounded-xl bg-paper p-5" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <p className="flex items-center gap-2 text-sm text-person-ink"><span className="size-2 rounded-full bg-person" aria-hidden="true" />Draft, not sent. {blocking ? "The file waits for this answer." : "The file is not waiting for this answer."}</p>
      <p className="mt-3 text-sm text-soft">To {to}</p>
      <label htmlFor={field} className="mt-0.5 block text-[17px] font-semibold tracking-[-0.015em]">{draft.subject}</label>
      <Textarea id={field} value={body} onChange={(e) => setBody(e.target.value)} readOnly={!mine} maxLength={5000} className="mt-3 min-h-60 bg-white text-base leading-relaxed" />
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {mine ? (
          <><Button type="submit" size="lg" className="px-4" disabled={pending}>{pending ? "Sending" : "Approve and send"}</Button><span className="text-sm text-soft">No real email is sent.</span></>
        ) : (
          <><Button type="button" variant="outline" size="lg" disabled={pending} onClick={() => start(() => switchRole("assistant"))}>View as {PEOPLE.assistant.name}</Button><span className="text-sm text-soft">An assistant approves this.</span></>
        )}
      </div>
    </form>
  );
}

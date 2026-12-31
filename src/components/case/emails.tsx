"use client";

import { useId, useState, useTransition } from "react";
import { sendRequest, switchRole } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PEOPLE } from "@/lib/people";
import type { Draft, Role } from "@/lib/types";
import type { CaseFile, ThreadItem } from "./case-view";

export function Emails({ file, role, thread }: { file: CaseFile; role: Role; thread: ThreadItem[] }) {
  return (
    <div className="stagger space-y-7 pb-16">
      {thread.map((m) => (
        <article key={m.id} className="border-t pt-6 first:border-t-0 first:pt-0">
          <header className="flex flex-wrap justify-between gap-x-4 text-sm text-soft"><span>{m.sender} to {m.recipient}</span><span className="figure">{m.at}</span></header>
          <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.015em]">{m.subject}</h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line">{m.body}</p>
          {m.link ? <p className="mt-4 text-sm text-soft"> <a href={m.link} target="_blank" className="text-brand underline underline-offset-4">Open it as the broker</a></p> : null}
          {m.attachments.length ? <p className="mt-3 text-sm text-soft">Attached: {m.attachments.join(", ")}</p> : null}
        </article>
      ))}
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
    <form className="border-t pt-6 first:border-t-0 first:pt-0" onSubmit={(e) => { e.preventDefault(); send(); }}>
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

"use client";

import { useId, useState, useTransition } from "react";
import { answerTask, switchRole } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { PEOPLE } from "@/lib/people";
import type { Role, SourceRef, Task } from "@/lib/types";

/** One question for an assistant, answered in one click where possible. */
export function TaskCard({ id, task, role, onSource }: { id: string; task: Task; role: Role; onSource: (ref: SourceRef) => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const field = useId();
  const mine = role === "assistant";
  const answer = (value: string | null) => start(async () => { const r = await answerTask({ id, gap: task.gap, value }); setError("error" in r ? r.error : null); });

  return (
    <div className="mt-6 rounded-xl bg-white p-5 shadow-lift">
      <p className="flex items-center gap-2 text-sm text-person-ink"><span className="size-2 rounded-full bg-person" aria-hidden="true" />{task.kind === "confirm" ? "Found in the property records, not confirmed yet" : "Unclear in the document"}</p>
      <p className="mt-2 text-[17px] tracking-[-0.015em]">{task.question}</p>
      {task.kind === "confirm" ? <p className="mt-1 text-sm text-soft">Source: {task.from}</p> : null}
      {mine ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {task.options.map((o) => <Button key={o.value} size="lg" variant={task.kind === "confirm" ? "default" : "outline"} className="px-4" disabled={pending} onClick={() => answer(o.value)}>{task.kind === "confirm" ? `Yes, use ${o.label}` : o.label}</Button>)}
            {task.source ? <Button size="lg" variant="ghost" className="xl:hidden" onClick={() => onSource(task.source!)}>Show the document</Button> : null}
            <Button size="lg" variant="ghost" disabled={pending} onClick={() => answer(null)}>{task.kind === "confirm" ? "No, ask the broker" : "Can't tell, ask the broker"}</Button>
          </div>
          {task.kind === "check" ? (
            <form className="mt-4 flex flex-wrap items-end gap-2 border-t pt-4" onSubmit={(e) => { e.preventDefault(); answer(typed); }}>
              <div><label htmlFor={field} className="mb-1 block text-sm text-soft">{task.options.length ? "Or type what you see" : "Type what you see"}</label>
                <input id={field} value={typed} onChange={(e) => { setTyped(e.target.value); setError(null); }} maxLength={200} autoComplete="off" className="h-9 w-52 rounded-lg border border-input px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" /></div>
              <Button type="submit" size="lg" variant="outline" disabled={pending || !typed.trim()}>Save</Button>
            </form>
          ) : null}
          {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
        </>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3"><Button variant="outline" size="lg" disabled={pending} onClick={() => start(() => switchRole("assistant"))}>View as {PEOPLE.assistant.name}, assistant</Button><span className="text-sm text-soft">An assistant answers this.</span></div>
      )}
    </div>
  );
}

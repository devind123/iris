"use client";

import { Check, LoaderCircle } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as motion from "motion/react-client";
import { useState, useTransition } from "react";
import { retry } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { RecordItem } from "./case-view";

/** The agents at work, one real step at a time. */
export function Working({ id, events, failed, stalled }: { id: string; events: RecordItem[]; failed: boolean; stalled: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const stopped = failed || stalled;
  return (
    <section className="pb-16">
      <h2 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">{stopped ? "Iris couldn't finish this file" : "Iris is working on this file"}</h2>
      <p className="mt-1.5 max-w-[60ch] text-soft">{stopped ? "The submission is safe. The free AI models are sometimes too busy to answer, and trying again usually works." : "Each step appears as it happens. It can take from ten seconds to two minutes, depending on how busy the free AI models are."}</p>
      <ol className="mt-6 rounded-xl bg-white p-5 shadow-lift" aria-live="polite">
        <AnimatePresence initial={false}>
          {events.map((e) => (
            <motion.li key={e.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }} className="flex gap-3 pb-4 last:pb-0">
              <span className="mt-1 grid size-4 shrink-0 place-items-center rounded-full bg-[#10a672] text-white" aria-hidden="true"><Check className="size-2.5" strokeWidth={3} /></span>
              <span className="min-w-0"><span className="block">{e.title}</span>{e.detail ? <span className="block text-sm text-soft">{e.detail}</span> : null}<span className="label">{e.actor}</span></span>
            </motion.li>
          ))}
        </AnimatePresence>
        {stopped ? null : <li className="mt-4 flex items-center gap-3 border-t pt-4 text-soft"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />Working on the next step</li>}
      </ol>
      {stopped ? <div className="mt-5 flex items-center gap-4"><Button size="lg" className="px-4" disabled={pending} onClick={() => start(async () => { const r = await retry(id); setError("error" in r ? r.error : null); })}>{pending ? "Starting" : "Try again"}</Button>{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</div> : null}
    </section>
  );
}

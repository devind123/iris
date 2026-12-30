"use client";

import { LoaderCircle, RotateCcw } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as motion from "motion/react-client";
import { useState, useTransition } from "react";
import { retry } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { actorIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import type { RecordItem } from "./case-view";
import { lookOf } from "./record";

/** The agents at work, one real step at a time. */
export function Working({ id, events, failed, stalled }: { id: string; events: RecordItem[]; failed: boolean; stalled: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const stopped = failed || stalled;
  return (
    <section className="pb-16">
      <h2 className="mt-8 text-[24px] leading-tight font-semibold tracking-[-0.03em]">{stopped ? "Iris couldn't finish this file" : "Iris is working on this file"}</h2>
      <p className="mt-1.5 max-w-[60ch] text-soft">{stopped ? "The submission is safe. The free AI models are sometimes too busy to answer, and trying again usually works." : "Each step appears as it happens. It can take from ten seconds to two minutes, depending on how busy the free AI models are."}</p>
      <ol className="mt-6 rounded-xl bg-white p-5 shadow-lift" aria-live="polite">
        <AnimatePresence initial={false}>
          {events.map((e) => { const Icon = actorIcon(e.actor); return (
            <motion.li key={e.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }} className="flex gap-4 pb-5">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-[10px]", lookOf(e))} aria-hidden="true"><Icon className="size-[18px]" strokeWidth={1.75} /></span>
              <span className="min-w-0 pt-0.5"><span className="block text-[15px] font-medium">{e.title}</span>{e.detail ? <span className="block text-[15px] text-ink/85">{e.detail}</span> : null}<span className="block text-[13px] text-soft">{e.actor}</span></span>
            </motion.li>
          ); })}
        </AnimatePresence>
        {stopped ? null : <li className="flex items-center gap-4 text-[15px] text-soft"><span className="grid size-9 place-items-center rounded-[10px] bg-sky/60 text-navy" aria-hidden="true"><LoaderCircle className="size-[18px] animate-spin" /></span>Working on the next step</li>}
      </ol>
      {stopped ? <div className="mt-5 flex items-center gap-4"><Button className="h-10 bg-navy px-4 hover:bg-[#0a4f94]" disabled={pending} onClick={() => start(async () => { const r = await retry(id); setError("error" in r ? r.error : null); })}><RotateCcw />{pending ? "Starting" : "Try again"}</Button>{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</div> : null}
    </section>
  );
}

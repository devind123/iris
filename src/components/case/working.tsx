"use client";

import { BookOpenCheck, FileSpreadsheet, FileText, Landmark, PenLine, Scale, ScanText, ShieldCheck, Sparkles, UserRound, Check, type LucideIcon } from "lucide-react";
import { animate, useReducedMotion } from "motion/react";
import * as motion from "motion/react-client";
import { useEffect, useRef, useState, useTransition } from "react";
import { retry } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Tile, type Hue } from "@/components/ui/tile";
import { cn } from "@/lib/utils";
import type { RecordItem } from "./case-view";

const EASE = [0.2, 0.7, 0.2, 1] as const;
/** How long each step stays the newest. Steps often arrive together, so a backlog plays faster. */
const PACE = { step: 520, behind: 300, end: 1100 };

const LOOK: Record<string, { icon: LucideIcon; hue: Hue }> = {
  "Document reader": { icon: ScanText, hue: "violet" },
  "Rules and gap test": { icon: Scale, hue: "indigo" },
  "Case agent": { icon: Sparkles, hue: "cyan" },
  "Broker writer": { icon: PenLine, hue: "blue" },
  "Brief writer": { icon: BookOpenCheck, hue: "emerald" },
  "Safety check": { icon: ShieldCheck, hue: "lime" },
  "Property records (stand-in)": { icon: Landmark, hue: "orange" },
};
const PERSON = { icon: UserRound, hue: "neutral" } as const;

/** What the agents are on, going by the last step that finished. */
function doing(last: RecordItem | undefined) {
  if (!last || last.title === "Submission received") return "Opening the attachments";
  if (last.title.startsWith("Opened ")) return "Reading every page";
  if (last.title.startsWith("Read ")) return "Checking the rules";
  return last.actor === "Rules and gap test" || last.actor === "Safety check" ? "Choosing the next step" : "Working on it";
}

type Props = { id: string; events: RecordItem[]; attachments: string[]; done: boolean; failed: boolean; stalled: boolean; onPlayed: () => void };

/** The agents at work. Every step is real, and they are shown one at a time. */
export function Working({ id, events, attachments, done, failed, stalled, onPlayed }: Props) {
  const still = useReducedMotion();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Someone who opens a long run part way through sees what has happened, then what comes next.
  const [shown, setShown] = useState(events.length > 3 ? events.length : 0);
  const finished = useRef(onPlayed);
  useEffect(() => { finished.current = onPlayed; });

  const behind = events.length - shown;
  useEffect(() => {
    if (behind > 0) {
      const next = setTimeout(() => setShown((n) => n + 1), behind > 2 ? PACE.behind : PACE.step);
      return () => clearTimeout(next);
    }
    if (!done) return;
    const end = setTimeout(() => finished.current(), PACE.end);
    return () => clearTimeout(end);
  }, [behind, done]);

  // Keeps the newest step in view, until the person scrolls for themselves.
  const newest = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    const stop = () => { follow.current = false; };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchmove", stop, { passive: true });
    return () => { window.removeEventListener("wheel", stop); window.removeEventListener("touchmove", stop); };
  }, []);
  useEffect(() => {
    // Waits for the new step to open before measuring.
    const move = setTimeout(() => { if (follow.current) newest.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" }); }, 250);
    return () => clearTimeout(move);
  }, [shown, still]);

  const steps = events.slice(0, shown);
  const stopped = (failed || stalled) && behind <= 0;
  const complete = done && behind <= 0;
  const opened = steps.some((e) => e.title.startsWith("Opened "));
  const read = steps.some((e) => e.title.startsWith("Read "));
  const first = events[0]?.t;

  return (
    <section className="pb-16">
      <header className="flex items-center justify-between gap-4">
        <h2 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">{stopped ? "Iris couldn't finish this file" : complete ? "Done" : "Iris is on it"}</h2>
        {stopped ? null : <Clock from={first} until={complete ? events.at(-1)?.t : undefined} />}
      </header>
      {stopped ? <p className="mt-1.5 text-soft">The submission is safe. The free AI was too busy to answer.</p> : null}

      {attachments.length && !stopped ? (
        <ul className="stagger mt-5 flex flex-wrap gap-2" aria-label="Documents">
          {attachments.map((name) => {
            const sheet = name.endsWith(".xlsx");
            const Icon = sheet ? FileSpreadsheet : FileText;
            return (
              <li key={name} className={cn("relative flex items-center gap-2 overflow-hidden rounded-lg bg-white px-3 py-2 text-sm shadow-lift", opened && !read && "scanning")}>
                <Icon className={cn("size-4", sheet ? "text-[#047857]" : "text-[#c2410c]")} strokeWidth={1.75} aria-hidden="true" />{name}
                {read ? <span className="pop grid size-4 place-items-center rounded-full bg-[#10a672] text-white"><Check className="size-2.5" strokeWidth={3} aria-hidden="true" /><span className="sr-only">read</span></span> : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <ol className="mt-4 rounded-xl bg-white p-5 shadow-lift" aria-live="polite">
        {steps.map((e, i) => {
          const last = i === steps.length - 1 && (complete || stopped);
          return (
            <motion.li key={e.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.4, ease: EASE }} className="relative">
              {last ? null : <motion.span aria-hidden="true" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.4, delay: 0.2, ease: EASE }} className="absolute top-10 bottom-0 left-4 w-px origin-top bg-line" />}
              <div className={cn("flex gap-3.5", !last && "pb-5")}>
                <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 22, delay: 0.08 }}><Tile {...(LOOK[e.actor] ?? PERSON)} className="size-8 [&>svg]:size-4" /></motion.span>
                <motion.span initial={{ x: 10 }} animate={{ x: 0 }} transition={{ duration: 0.4, ease: EASE }} className="min-w-0 flex-1 pt-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-medium"><Title text={e.title} /></span><span className="text-[13px] text-soft tabular-nums">{e.actor}{first === undefined ? "" : `, ${Math.max(0, Math.round((e.t - first) / 1000))} s`}</span></span>
                  {e.detail && !e.title.startsWith("Opened ") ? <span className="mt-0.5 line-clamp-2 text-sm text-soft" title={e.detail}>{e.detail}</span> : null}
                </motion.span>
              </div>
            </motion.li>
          );
        })}
        {stopped || complete ? null : (
          <li className="flex items-center gap-3.5">
            <span className="grid size-8 shrink-0 place-items-center" aria-hidden="true"><span className="thinking" /></span>
            <span className="iris-shimmer font-medium">{doing(steps.at(-1))}</span>
          </li>
        )}
      </ol>
      <div ref={newest} className="h-6" aria-hidden="true" />
      {stopped ? <div className="flex items-center gap-4"><Button size="lg" className="px-4" disabled={pending} onClick={() => start(async () => { const r = await retry(id); setError("error" in r ? r.error : null); })}>{pending ? "Starting" : "Try again"}</Button>{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</div> : null}
    </section>
  );
}

/** Counts a number in a step title up to its real value, such as "Read 23 values". */
function Title({ text }: { text: string }) {
  const [, before, figure, after] = /^(Read )(\d+)( .*)$/.exec(text) ?? [];
  const still = useReducedMotion();
  const node = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!figure || still) return;
    const run = animate(0, Number(figure), { duration: 0.8, ease: "easeOut", onUpdate: (v) => { if (node.current) node.current.textContent = String(Math.round(v)); } });
    return () => run.complete();
  }, [figure, still]);
  return figure ? <><span className="sr-only">{text}</span><span aria-hidden="true">{before}<span ref={node} className="tabular-nums">{figure}</span>{after.replace(", each checked against its source", ", each checked")}</span></> : text;
}

/** Seconds since the run began. It stops on the time of the last real step. */
function Clock({ from, until }: { from: number | undefined; until: number | undefined }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (until !== undefined) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [until]);
  const at = until ?? now;
  if (from === undefined || at === null) return null;
  return <span key={until === undefined ? "going" : "ended"} className="rise rounded-full bg-secondary px-2.5 py-1 text-[13px] text-soft tabular-nums" aria-hidden="true">{until === undefined ? "" : "Finished in "}{Math.max(0, Math.round((at - from) / 1000))} s</span>;
}

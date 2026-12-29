"use client";

import { RotateCcw } from "lucide-react";
import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ACTION_LABEL } from "@/lib/format";
import type { Gap } from "@/lib/types";
import { cn } from "@/lib/utils";

const RESULT = {
  blocking: "This holds the file",
  non_blocking: "Nothing is on hold",
  not_needed: "Not needed",
} as const;

/** Runs a marker across every possible value and shows what the rules return at each one. */
export function GapSweep({ gap }: { gap: Gap }) {
  const { segments, unit } = gap.sweep;
  const from = segments[0].from;
  const to = segments[segments.length - 1].to;
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.6 });
  const [value, setValue] = useState(from);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!seen) return;
    const controls = animate(from, to, {
      duration: still ? 0 : 2.2, ease: [0.45, 0, 0.35, 1], delay: still ? 0 : 0.25,
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [seen, still, from, to, run]);

  const span = to - from + 1;
  const now = segments.find((s) => value >= s.from && value <= s.to) ?? segments[0];
  const blocking = gap.result === "blocking";

  return (
    <div ref={box} className="rounded-xl bg-white p-5 shadow-lift">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-[17px] tracking-[-0.015em]">{gap.field} <span className="text-soft">of the {gap.subject.charAt(0).toLowerCase() + gap.subject.slice(1)}</span></h3>
        <span className={cn("flex items-center gap-2 text-sm", blocking ? "text-person-ink" : "text-navy")}>
          <span className={cn("size-2 rounded-full", blocking ? "bg-person" : "bg-navy")} aria-hidden="true" />{RESULT[gap.result]}
        </span>
      </div>

      <div className="mt-6" aria-hidden="true">
        <div className="relative h-7">
          <span className="figure absolute bottom-1 -translate-x-1/2 whitespace-nowrap" style={{ left: `clamp(52px, ${((value - from + 0.5) / span) * 100}%, calc(100% - 52px))` }}>
            {value} {ACTION_LABEL[now.outcome].toLowerCase()}
          </span>
        </div>
        <div className="relative flex h-9 gap-0.5">
          {segments.map((s) => (
            <span key={s.from} style={{ flexGrow: s.to - s.from + 1 }}
              className={cn("flex basis-0 items-center rounded-sm px-3 text-sm", s.outcome === "quote" ? "bg-sky text-navy" : "bg-[#dcd8d2] text-ink")}>
              {ACTION_LABEL[s.outcome]}
            </span>
          ))}
          <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-ink" style={{ left: `${((value - from + 0.5) / span) * 100}%` }} />
        </div>
        <div className="figure mt-1.5 flex justify-between text-soft"><span>{from}</span><span>{to}</span></div>
      </div>

      <div className="mt-3 flex items-start justify-between gap-6">
        <p className="max-w-[56ch] text-soft">{gap.finding}</p>
        <button type="button" onClick={() => setRun((n) => n + 1)} className="flex shrink-0 items-center gap-1.5 rounded px-1 text-sm text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-navy" aria-label={`Replay the test for ${unit.toLowerCase()}`}>
          <RotateCcw className="size-3.5" />Replay
        </button>
      </div>
    </div>
  );
}

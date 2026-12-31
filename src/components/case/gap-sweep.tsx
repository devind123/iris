"use client";

import { Check, CirclePause, RotateCcw } from "lucide-react";
import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Tag } from "@/components/ui/tag";
import type { Gap, Sweep } from "@/engine/assess";
import { ACTION_LABEL } from "@/lib/format";
import { PEOPLE } from "@/lib/people";
import type { Action, Decider } from "@/lib/types";
import { cn } from "@/lib/utils";

const RESULT = { blocking: "This holds the file", non_blocking: "Nothing is on hold", not_needed: "Not needed" } as const;
const TONE: Record<Action, string> = { quote: "bg-[#d1fae5] text-quote", refer: "bg-[#dbeafe] text-refer", decline: "bg-[#fee2e2] text-decline" };

/** Names the outcome, and the person too when the gap changes who decides. */
const naming = (parts: { route: Decider }[]) => {
  const many = new Set(parts.map((p) => p.route)).size > 1;
  return (p: { outcome: Action; route: Decider }) => ACTION_LABEL[p.outcome] + (many ? `, ${PEOPLE[p.route].title.toLowerCase()}` : "");
};

/** One missing detail, what was tested, and whether it can change the decision. */
export function GapSweep({ gap }: { gap: Gap }) {
  const [run, setRun] = useState(0);
  const blocking = gap.result === "blocking";
  // When answers differ the chart already says so, and the sentence is for screen readers.
  const shows = blocking && !gap.mandatory && gap.sweep !== null && !gap.finding.includes("also depends");
  const scale = gap.sweep?.kind === "scale" ? gap.sweep : null;
  return (
    <div className="rounded-xl bg-white p-5 shadow-lift">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="text-[17px] font-medium tracking-[-0.015em]">{gap.field}{gap.subject ? <span className="font-normal text-soft"> of the {gap.subject.charAt(0).toLowerCase() + gap.subject.slice(1)}</span> : null}</h3>
        <Tag tone={blocking ? "person" : "quote"} icon={blocking ? CirclePause : Check}>{RESULT[gap.result]}</Tag>
      </div>
      {scale ? <Scale key={run} sweep={scale} /> : gap.sweep?.kind === "options" ? <Options sweep={gap.sweep} /> : null}
      <div className="mt-3 flex items-start justify-between gap-6">
        <p className="max-w-[56ch] text-soft">{shows ? <span className="sr-only">{gap.finding}</span> : gap.finding}{gap.evidence ? ` From ${gap.evidence}.` : ""}</p>
        {scale ? (
          <button type="button" onClick={() => setRun((n) => n + 1)} className="flex shrink-0 items-center gap-1.5 rounded px-1 text-sm text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand" aria-label={`Replay the test for ${gap.field.toLowerCase()}`}>
            <RotateCcw className="size-3.5" />Replay
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Options({ sweep }: { sweep: Extract<Sweep, { kind: "options" }> }) {
  const name = naming(sweep.options);
  return (
    <ul className="stagger mt-5 grid gap-1 sm:auto-cols-fr sm:grid-flow-col">
      {sweep.options.map((o) => (
        <li key={o.label}><span className="figure mb-1.5 block text-soft">{o.label}</span><span className={cn("block rounded-sm px-3 py-2 text-sm", TONE[o.outcome])}>{name(o)}</span></li>
      ))}
    </ul>
  );
}

/** Runs a marker across every possible year and shows what the rules return at each one. */
function Scale({ sweep }: { sweep: Extract<Sweep, { kind: "scale" }> }) {
  const { segments } = sweep;
  const from = segments[0].from;
  const to = segments[segments.length - 1].to;
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.6 });
  const [value, setValue] = useState(from);

  useEffect(() => {
    if (!seen) return;
    const controls = animate(from, to, { duration: still ? 0 : 2.2, ease: [0.45, 0, 0.35, 1], delay: still ? 0 : 0.25, onUpdate: (v) => setValue(Math.round(v)) });
    return () => controls.stop();
  }, [seen, still, from, to]);

  const name = naming(segments);
  const left = `${((value - from + 0.5) / (to - from + 1)) * 100}%`;
  const now = segments.find((s) => value >= s.from && value <= s.to) ?? segments[0];
  return (
    <div ref={box} className="mt-6" aria-hidden="true">
      <div className="relative h-7">
        <span className="figure absolute bottom-1 -translate-x-1/2 whitespace-nowrap" style={{ left: `clamp(52px, ${left}, calc(100% - 52px))` }}>{value} {ACTION_LABEL[now.outcome].toLowerCase()}</span>
      </div>
      <div className="relative flex h-9 gap-0.5">
        {segments.map((s) => (
          <span key={s.from} style={{ flexGrow: s.to - s.from + 1 }} className={cn("flex min-w-0 basis-0 items-center overflow-hidden rounded-sm px-3 text-sm whitespace-nowrap", TONE[s.outcome])}>{name(s)}</span>
        ))}
        <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-ink" style={{ left }} />
      </div>
      <div className="figure mt-1.5 flex gap-0.5 text-soft">
        {segments.map((s, i) => <span key={s.from} style={{ flexGrow: s.to - s.from + 1 }} className="flex min-w-0 basis-0 justify-between"><span>{i === 0 || (s.to - s.from + 1) / (to - from + 1) > 0.14 ? s.from : ""}</span>{i === segments.length - 1 ? <span>{to}</span> : null}</span>)}
      </div>
    </div>
  );
}

"use client";

import { Check as Tick, Minus, X } from "lucide-react";
import { useState } from "react";
import { Section } from "@/components/ui/section";
import type { Check } from "@/engine/assess";
import { cn } from "@/lib/utils";

const ORDER = ["fired", "open", "clear", "na"] as const;
type Row = { key: string; name: string; note: string | null; actual: string; limit: string; state: "failed" | "open" | "passed" | "na" };

const none = (text: string) => (text === "none" ? "None" : text);
/** One row for each figure a rule looks at, so the claims rule has two. What failed or is open comes first. */
const rowsOf = (checks: Check[]): Row[] => ORDER.flatMap((status) => checks.filter((c) => c.status === status)).flatMap((c): Row[] => {
  if (c.limits.length) return c.limits.map((l): Row => ({ key: l.name, name: l.name, note: null, actual: none(l.actual), limit: none(l.limit), state: l.ok ? "passed" : "failed" })).toSorted((a, b) => Number(a.state !== "failed") - Number(b.state !== "failed"));
  const state = c.status === "fired" ? "failed" : c.status === "clear" ? "passed" : c.status;
  return [{ key: c.rule, name: c.label, note: state === "open" ? `Not known yet${c.detail ? `: ${c.detail}` : ""}` : c.detail, actual: "", limit: "", state }];
});

const GROUPS = [
  { state: "failed", label: "Failed", on: "border-decline-line bg-decline-tint text-decline" },
  { state: "open", label: "Open", on: "border-person-line bg-person-tint text-person-ink" },
  { state: "passed", label: "Passed", on: "border-quote-line bg-quote-tint text-quote" },
  { state: "na", label: "Not relevant", on: "border-line bg-secondary text-ink" },
] as const;
const FIRST = 8;

/** The appetite guide, one group at a time, so it reads the same with eight rules or eighty. Opens on what needs attention. */
export function Checks({ checks, version }: { checks: Check[]; version: string }) {
  const [picked, setPicked] = useState<Row["state"] | null>(null);
  const [all, setAll] = useState(false);
  const rows = rowsOf(checks);
  const groups = GROUPS.map((g) => ({ ...g, rows: rows.filter((r) => r.state === g.state) })).filter((g) => g.rows.length);
  const group = groups.find((g) => g.state === picked) ?? groups[0];
  if (!group) return null;
  const shown = all ? group.rows : group.rows.slice(0, FIRST);
  return (
    <Section id="rules" className="scroll-mt-8" title="Rules" about={`Appetite guide version ${version}, written by us for this demo. Tarnfield's own guide would replace it.`}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show rules">
        {groups.map((g) => {
          const on = g === group;
          return (
            <button key={g.state} type="button" aria-pressed={on} onClick={() => { setPicked(g.state); setAll(false); }}
              className={cn("flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand", on ? cn("font-medium", g.on) : "bg-white text-soft hover:border-input hover:text-ink")}>
              <Mark state={g.state} />{g.label}<span className="tabular-nums">{g.rows.length}</span>
            </button>
          );
        })}
      </div>
      <ul key={group.state} className="rise mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2">
        {shown.map((r) => (
          <li key={r.key} className="min-w-0">
            <span className="block text-sm leading-5 text-soft">{r.name}</span>
            {r.limit ? (
              <span className="mt-0.5 block text-[15px] leading-6 tabular-nums">
                <span className={cn("font-medium", r.state === "failed" && "text-decline")}>{r.actual}</span>
                <span className="ml-2 text-sm text-soft">{r.limit === "None" ? "none allowed" : `limit ${r.limit}`}</span>
              </span>
            ) : r.note ? <span className="mt-0.5 block text-[15px] leading-6">{r.note}</span> : null}
          </li>
        ))}
      </ul>
      {group.rows.length > shown.length ? <button type="button" onClick={() => setAll(true)} className="mt-5 cursor-pointer rounded text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand">Show {group.rows.length - shown.length} more</button> : null}
    </Section>
  );
}

function Mark({ state }: { state: Row["state"] }) {
  if (state === "open") return <span className="grid size-4 place-items-center" aria-hidden="true"><span className="size-2 rounded-full bg-person" /></span>;
  const Icon = state === "failed" ? X : state === "passed" ? Tick : Minus;
  return <Icon className="size-4" strokeWidth={2.25} aria-hidden="true" />;
}

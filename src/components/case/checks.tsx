import { Check as Tick, ChevronDown, Minus, X } from "lucide-react";
import { About } from "@/components/ui/tip";
import type { Check } from "@/engine/assess";
import { cn } from "@/lib/utils";

const STATE = { fired: "Failed", open: "Not known yet", clear: "Passed", na: "Doesn't apply" } as const;

/** Every rule in the appetite guide. What failed or is open is in view; the rest folds away. */
export function Checks({ checks, version }: { checks: Check[]; version: string }) {
  const of = (status: Check["status"]) => checks.filter((c) => c.status === status);
  const first = [...of("fired"), ...of("open")];
  return (
    <section>
      <div className="mb-3 flex items-center gap-1.5"><h2 className="text-[17px] font-semibold tracking-[-0.015em]">Rules</h2><About about="the rules">Appetite guide version {version}, written by us for this demo. Tarnfield&apos;s own guide would replace it.</About></div>
      <div className="overflow-hidden rounded-xl bg-white shadow-lift">
        {first.length ? <ul>{first.map((c) => <Rule key={c.rule} check={c} />)}</ul> : null}
        <Fold title="passed" checks={of("clear")} />
        <Fold title={of("na").length === 1 ? "doesn't apply" : "don't apply"} checks={of("na")} />
      </div>
    </section>
  );
}

function Fold({ title, checks }: { title: string; checks: Check[] }) {
  if (!checks.length) return null;
  return (
    <details className="group border-t first:border-t-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
        <Mark status={checks[0].status} />
        <span className="flex-1">{checks.length} {title}</span>
        <ChevronDown className="size-4 text-soft transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="border-t bg-paper">{checks.map((c) => <Rule key={c.rule} check={c} />)}</ul>
    </details>
  );
}

const Mark = ({ status }: { status: Check["status"] }) => (
  <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true">
    {status === "clear" ? <Tick className="size-4 text-quote" strokeWidth={2.25} /> : status === "fired" ? <X className="size-4 text-decline" strokeWidth={2.25} />
      : status === "na" ? <Minus className="size-4 text-soft" strokeWidth={2} /> : <span className="size-2 rounded-full bg-person" />}
  </span>
);

function Rule({ check: c }: { check: Check }) {
  return (
    <li className="flex gap-3 border-b px-4 py-3 last:border-b-0">
      <span className="flex h-6 items-center"><Mark status={c.status} /></span>
      <span className="min-w-0 flex-1">
        <span className="block">{c.label}</span>
        {c.limits.map((l) => <span key={l.name} className={cn("block text-sm tabular-nums", l.ok ? "text-soft" : "font-medium text-decline")}>{l.name}: {l.actual}, {l.limit === "none" ? "none allowed" : `limit ${l.limit}`}</span>)}
        {c.detail ? <span className="block text-sm text-soft">{c.detail}</span> : null}
      </span>
      <span className={cn("shrink-0 text-sm leading-6", c.status === "open" ? "text-person-ink" : c.status === "fired" ? "font-medium text-decline" : "text-soft")}>{STATE[c.status]}</span>
    </li>
  );
}

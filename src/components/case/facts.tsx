import { BadgeDollarSign, Building2, CloudRain, FileWarning, Home, MapPin, Search, Tags, Users, Warehouse, type LucideIcon } from "lucide-react";
import { meterFor } from "@/lib/meters";
import type { SourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";

const ICON: Record<string, LucideIcon> = { business: Tags, largest: Building2, roof: Home, warehouse: Warehouse, state: MapPin, claims: FileWarning, revenue: BadgeDollarSign, payroll: Users };

/** The facts behind the recommendation. Each card opens the document it came from. */
export function Facts({ file, selected, onSource }: { file: CaseFile; selected: SourceRef | null; onSource: (ref: SourceRef) => void }) {
  return (
    <ul className={cn("grid gap-3 sm:grid-cols-2", file.data.facts.length % 3 !== 1 && "2xl:grid-cols-3")}>
      {file.data.facts.map((fact) => {
        const Icon = ICON[fact.id] ?? CloudRain;
        const { source } = fact;
        const on = Boolean(source && selected && source.doc === selected.doc && source.key === selected.key);
        const meter = meterFor(fact, file.data, file.route);
        const [main, ...rest] = fact.value.split(", ");
        return (
          <li key={fact.id}>
            <button type="button" disabled={!source} onClick={() => source && onSource(source)} aria-pressed={on} title={source ? `Show in ${source.where}` : undefined}
              className={cn("group flex h-full w-full flex-col rounded-xl bg-white p-4 text-left shadow-[0_0_0_1px_var(--line)] transition-shadow duration-200 enabled:cursor-pointer enabled:hover:shadow-[0_0_0_1.5px_var(--navy)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy", on && "bg-sky/45 shadow-[0_0_0_1.5px_var(--navy)]")}>
              <span className="flex w-full items-center gap-2 text-[13px] text-soft">
                <Icon className="size-4 text-refer" strokeWidth={1.75} aria-hidden="true" />{fact.label}
                {source ? <Search className={cn("ml-auto size-3.5 text-navy transition-opacity", on ? "opacity-100" : "opacity-0 group-hover:opacity-100")} strokeWidth={2} aria-hidden="true" /> : null}
              </span>
              <span className="mt-2 block text-[19px] leading-snug font-semibold tracking-[-0.02em] tabular-nums">{main}</span>
              {rest.length ? <span className="block text-sm">{rest.join(", ")}</span> : null}
              {meter ? (
                <span className="mt-auto block w-full pt-3">
                  <span className="block h-1.5 overflow-hidden rounded-full bg-[#e6e9ee]"><span className={cn("block h-full rounded-full", meter.over ? "bg-decline" : "bg-quote")} style={{ width: `${Math.max(2, Math.min(100, (meter.value / meter.limit) * 100))}%` }} /></span>
                  <span className={cn("mt-1.5 block text-xs", meter.over ? "font-medium text-decline" : "text-soft")}>{meter.label}{meter.over ? ", over the limit" : ""}</span>
                </span>
              ) : fact.note ? <span className="mt-1 block text-[13px] text-soft">{fact.note}</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

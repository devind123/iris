import { Check as Tick, X } from "lucide-react";
import type { Check } from "@/engine/assess";
import { cn } from "@/lib/utils";

/** Every rule in the appetite guide, and how this file did against it. */
export function Checks({ checks, version }: { checks: Check[]; version: string }) {
  return (
    <section>
      <h2 className="mb-1 text-[17px] font-semibold tracking-[-0.015em]">Appetite guide</h2>
      <p className="mb-3 text-sm text-soft">Version {version}, written by us for this demo. Tarnfield&apos;s own guide would replace it.</p>
      <ul className="overflow-hidden rounded-xl bg-white shadow-lift">
        {checks.map((c) => (
          <li key={c.rule} className="flex items-baseline gap-3 border-b px-4 py-2.5 last:border-b-0">
            <span className="grid size-4 shrink-0 translate-y-0.5 place-items-center" aria-hidden="true">
              {c.status === "clear" ? <Tick className="size-4 text-quote" strokeWidth={2.25} /> : c.status === "fired" ? <X className="size-4 text-decline" strokeWidth={2.25} /> : <span className="size-2 rounded-full bg-person" />}
            </span>
            <span className="flex-1">{c.label}</span>
            <span className={cn("text-right text-sm", c.status === "open" ? "text-person-ink" : c.status === "fired" ? "font-medium text-decline" : "text-soft")}>
              {c.status === "clear" ? "Met" : c.status === "fired" ? "Not met" : "Not known yet"}{c.detail ? `: ${c.detail}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { Check as Tick, CircleHelp, X } from "lucide-react";
import { Tag } from "@/components/ui/tag";
import type { Check } from "@/engine/assess";
import { cn } from "@/lib/utils";

/** Every rule in the appetite guide, and how this file did against it. */
export function Checks({ checks, version }: { checks: Check[]; version: string }) {
  const met = checks.filter((c) => c.status === "clear").length;
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h2 className="text-lg font-medium tracking-[-0.02em]">Appetite guide</h2>
        <Tag tone={met === checks.length ? "quote" : "plain"} icon={met === checks.length ? Tick : undefined}>{met} of {checks.length} rules met</Tag>
        <p className="text-[13px] text-soft">Version {version}, written by us for this demo</p>
      </div>
      <ul className="grid overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_var(--line)] md:grid-cols-2">
        {checks.toSorted((a, b) => Number(a.status === "clear") - Number(b.status === "clear")).map((c) => (
          <li key={c.rule} className={cn("flex items-start gap-3 border-b px-4 py-3 text-[15px] md:odd:border-r", c.status === "fired" && "bg-decline-tint/50", c.status === "open" && "bg-person-tint/60")}>
            <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", c.status === "clear" ? "bg-quote-tint text-quote" : c.status === "fired" ? "bg-decline text-white" : "bg-person-ink text-white")} aria-hidden="true">
              {c.status === "clear" ? <Tick className="size-3" strokeWidth={3} /> : c.status === "fired" ? <X className="size-3" strokeWidth={3} /> : <CircleHelp className="size-3.5" strokeWidth={2.25} />}
            </span>
            <span className="min-w-0 flex-1 leading-snug">{c.label}
              {c.status === "clear" ? <span className="sr-only">: met</span> : <span className={cn("block text-[13px]", c.status === "fired" ? "text-decline" : "text-person-ink")}>{c.status === "fired" ? "Not met" : "Not known yet"}{c.detail ? `: ${c.detail}` : ""}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

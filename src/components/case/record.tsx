import { Printer } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { actorIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import type { RecordItem } from "./case-view";

/** What each kind of entry looks like. Decisions stand out, refusals are easy to find. */
export function lookOf(e: Pick<RecordItem, "title" | "actor">) {
  if (/^Decision: Quote/.test(e.title)) return "bg-quote text-white";
  if (/^Decision: Decline/.test(e.title)) return "bg-decline text-white";
  if (/^Referred/.test(e.title)) return "bg-refer text-white";
  if (/refused/.test(e.title)) return "bg-decline-tint text-decline";
  if (/^(Case agent|Document reader|Rules|Brief writer|Broker writer|Safety)/.test(e.actor)) return "bg-sky text-navy";
  return "bg-secondary text-[#4a4744]";
}

export function Record({ id, events }: { id: string; events: RecordItem[] }) {
  return (
    <section className="pb-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium tracking-[-0.02em]">Everything that happened to this file</h2>
        <Link href={`/cases/${id}/print`} className={cn(buttonVariants({ variant: "outline" }), "h-9 px-3.5")}><Printer />Printable record</Link>
      </div>
      <p className="mt-1 mb-5 max-w-[64ch] text-sm text-soft">Entries can be added but never changed or removed. The database refuses it.</p>
      <ol className="rounded-xl bg-white p-5 shadow-[0_0_0_1px_var(--line)] md:p-6">
        {events.map((e, i) => {
          const Icon = actorIcon(e.actor);
          return (
            <li key={e.id} className="relative flex gap-4 pb-6 last:pb-0">
              {i < events.length - 1 ? <span className="absolute top-9 bottom-0 left-[17px] w-px bg-line" aria-hidden="true" /> : null}
              <span className={cn("relative grid size-9 shrink-0 place-items-center rounded-[10px]", lookOf(e))} aria-hidden="true"><Icon className="size-[18px]" strokeWidth={1.75} /></span>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4"><p className="text-[15px] font-medium">{e.title}</p><time className="text-[13px] text-soft tabular-nums">{e.at}</time></div>
                {e.detail ? <p className="mt-0.5 text-[15px] text-ink/85">{e.detail}</p> : null}
                <p className="mt-0.5 text-[13px] text-soft">{e.actor}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

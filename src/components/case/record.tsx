import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { RecordItem } from "./case-view";

export function Record({ id, events, saved }: { id: string; events: RecordItem[]; saved: boolean }) {
  return (
    <section className="pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em]">Everything that happened</h2>
        <Link href={`/cases/${id}/print`} className={buttonVariants({ variant: "outline" })}>Printable record</Link>
      </div>
      <p className="mt-1 mb-6 max-w-[60ch] text-sm text-soft">Entries can never be changed or removed.{saved ? " Iris read this sample in an earlier run; use Run it live in the inbox to watch one now." : ""}</p>
      <ol className="stagger space-y-6">
        {events.map((e) => (
          <li key={e.id} className="grid gap-x-6 gap-y-0.5 sm:grid-cols-[170px_minmax(0,1fr)]">
            <time className="figure pt-0.5 text-soft">{e.at}</time>
            <div><p className="font-medium">{e.title}</p>{e.detail ? <p className="mt-0.5">{e.detail}</p> : null}<p className="text-sm text-soft">{e.actor}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

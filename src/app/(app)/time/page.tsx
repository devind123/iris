import { CircleCheck, FlaskConical, Gauge, Hourglass, Reply, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { IconTile } from "@/components/ui/icon-tile";
import { Tag } from "@/components/ui/tag";
import { elapsed } from "@/lib/format";
import { simulatedMonth, SIMULATED, type Timeline } from "@/lib/simulated-month";
import { HOURS_PER_DAY, percentile, workingHours } from "@/lib/working-time";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "Time" };

const hours = (h: number | null) => (h === null ? "None yet" : h < 0.1 ? "Under 0.1 h" : `${h.toFixed(1)} h`);
const seconds = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);

export default async function TimePage() {
  const { store, workspace } = await session();
  const times = await store.listTimes(workspace);
  const read = times.filter((t) => t.seconds > 0 && t.untouched);
  const month = simulatedMonth();
  const complete = month.filter((m) => m.complete);
  const missing = month.filter((m) => !m.complete);
  const firstReply = (m: Timeline) => workingHours(m.arrived, m.requested ?? m.decided);
  const sameDay = complete.filter((m) => workingHours(m.arrived, m.decided) <= HOURS_PER_DAY).length / complete.length;

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-7 md:px-8 md:py-8">
      <h1 className="text-[30px] leading-tight font-medium tracking-[-0.035em]">Where the time goes</h1>
      <p className="mt-3 max-w-[64ch] text-soft">Every step is timestamped, so Tarnfield can see for the first time where its three working days go. We measure time to first reply and time to decision separately, because nobody could say which one the three days counts.</p>

      <section className="mt-9">
        <h2 className="text-lg font-medium tracking-[-0.02em]">Measured in this workspace</h2>
        <p className="mt-1 mb-4 max-w-[64ch] text-sm text-soft">
          {read.length ? <>The agents prepared a file in {seconds(Math.round(percentile(read.map((t) => t.seconds), 0.5)!))} at the median and {seconds(Math.round(percentile(read.map((t) => t.seconds), 0.9)!))} at the 90th percentile, over {read.length} real runs. </> : null}
          Sample arrival times are set when you first open Iris, so replies and decisions show how long you took.
        </p>
        <div className="overflow-x-auto rounded-xl bg-white shadow-lift">
          <table className="w-full min-w-[560px] text-left">
            <thead className="text-sm text-soft"><tr>{["Submission", "Agents took", "First reply after", "Decision after"].map((h, i) => <th key={h} className={`border-b px-5 py-3 font-normal ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>
              {times.map((t) => (
                <tr key={t.id} className="border-b last:border-b-0">
                  <td className="px-5 py-3"><Link href={`/cases/${t.id}?tab=record`} className="underline decoration-input underline-offset-4 hover:decoration-navy">{t.insured}</Link></td>
                  <td className="figure px-5 text-right">{t.seconds ? seconds(t.seconds) : "Working"}</td>
                  <td className="figure px-5 text-right">{t.firstReply ? elapsed(t.arrived, t.firstReply) : <span className="inline-flex items-center gap-1.5 text-soft"><Hourglass className="size-3.5" strokeWidth={1.75} aria-hidden="true" />Not yet</span>}</td>
                  <td className="figure px-5 text-right">{t.decided ? elapsed(t.arrived, t.decided) : <span className="inline-flex items-center gap-1.5 text-soft"><Hourglass className="size-3.5" strokeWidth={1.75} aria-hidden="true" />Not yet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="flex flex-wrap items-center gap-3 text-lg font-medium tracking-[-0.02em]">What a month would show <Tag icon={FlaskConical}>Simulated</Tag></h2>
        <p className="mt-1 mb-6 max-w-[64ch] text-sm text-soft">{SIMULATED.count} invented submissions, {Math.round(SIMULATED.missing * 100)}% of them missing something, with waiting times we made up. It shows the view, not a result. Working hours are Monday to Friday, 9 to 5 Eastern, without holidays.</p>

        <dl className="grid overflow-hidden rounded-xl bg-white shadow-lift sm:grid-cols-3">
          {([
            ["First reply, every file", Send, month.map(firstReply)],
            ["Complete file to decision", Gauge, complete.map((m) => workingHours(m.arrived, m.decided))],
            ["Broker's reply to decision", Reply, missing.map((m) => workingHours(m.replied!, m.decided))],
          ] as const).map(([name, icon, values]) => (
            <div key={name} className="flex gap-4 border-b p-5 last:border-b-0 sm:border-r sm:border-b-0 sm:last:border-r-0">
              <IconTile icon={icon} size="md" />
              <div><dt className="text-sm text-soft">{name}</dt>
              <dd className="mt-0.5 text-[28px] leading-tight font-semibold tracking-[-0.03em] tabular-nums">{hours(percentile([...values], 0.5))}</dd>
              <dd className="mt-1 text-[13px] text-soft">Median. 90th percentile {hours(percentile([...values], 0.9))}</dd></div>
            </div>
          ))}
        </dl>
        <p className="mt-4 flex items-center gap-2 text-sm"><CircleCheck className="size-4 text-quote" strokeWidth={2} aria-hidden="true" />{Math.round(sameDay * 100)}% of the simulated complete files were decided within one working day, which is Tarnfield&apos;s goal.</p>

        <h3 className="mt-10 mb-5">Average working hours per file, by who has it</h3>
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          <Stages title={`Complete files, ${complete.length}`} rows={stages(complete)} />
          <Stages title={`Files missing something, ${missing.length}`} rows={stages(missing)} />
        </div>
      </section>
    </div>
  );
}

const SCALE = 10;
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
function stages(list: Timeline[]): [string, number][] {
  return [
    ["Iris, preparing", mean(list.map((m) => workingHours(m.arrived, m.prepared)))],
    ["Assistant, approving the request", mean(list.map((m) => (m.requested ? workingHours(m.prepared, m.requested) : 0)))],
    ["Broker, replying", mean(list.map((m) => (m.requested ? workingHours(m.requested, m.replied!) : 0)))],
    ["Underwriter, deciding", mean(list.map((m) => workingHours(m.replied ?? m.prepared, m.decided)))],
  ];
}

/** Both panels share one scale, so the bars can be compared across them. */
function Stages({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <figure>
      <figcaption className="mb-3 text-sm text-soft">{title}</figcaption>
      <ul className="space-y-3">
        {rows.map(([name, h]) => (
          <li key={name} title={`${name}: ${hours(h)}`}>
            <span className="flex justify-between text-sm"><span>{name}</span><span className="figure">{h === 0 ? "None" : hours(h)}</span></span>
            <span className="mt-1 block h-2.5 border-l border-input"><span className="block h-full rounded-r-[4px] bg-navy" style={{ width: `${Math.min(100, (h / SCALE) * 100)}%` }} /></span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

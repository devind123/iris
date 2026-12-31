import { BookOpenCheck, CalendarCheck, FlaskConical, Hourglass, MailCheck, Reply, Send, Timer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Card, Columns, Figures, Split } from "@/components/dashboard/charts";
import { Follow } from "@/components/shell/follow";
import { Tag } from "@/components/ui/tag";
import { Reveal } from "@/components/ui/reveal";
import { About } from "@/components/ui/tip";
import { ACTION_LABEL } from "@/lib/format";
import { HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import { simulatedMonth, SIMULATED, type Timeline } from "@/lib/simulated-month";
import type { Case } from "@/lib/types";
import { hoursOpen, rowFor, summarise } from "@/lib/work";
import { HOURS_PER_DAY, percentile, workingHours, workingTime } from "@/lib/working-time";
import { session } from "@/server/session";

export const metadata: Metadata = { title: "Dashboard" };

const HOURS = "Working hours are Monday to Friday, 9 to 5 Eastern. Holidays are not taken out.";
const seconds = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);
const median = (list: number[]) => percentile(list, 0.5) ?? 0;
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

export default async function DashboardPage() {
  const { store, workspace } = await session();
  const [cases, times] = await Promise.all([store.listCases(workspace), store.listTimes(workspace)]);

  return (
    <div className="relative isolate">
      <div className="glow absolute inset-x-0 top-0 -z-10 h-[150px]" aria-hidden="true" />
      <div className="mx-auto max-w-[1360px] px-5 py-8 md:px-8 md:py-10 min-[90rem]:px-10">
        <Follow on={cases.some((c) => c.status === "working")} />
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Dashboard</h1>
        <Workspace cases={cases} times={times} />
        <Month />
      </div>
    </div>
  );
}

type Times = Awaited<ReturnType<Awaited<ReturnType<typeof session>>["store"]["listTimes"]>>;

/** Everything here is measured from the files in this workspace. */
function Workspace({ cases, times }: { cases: Case[]; times: Times }) {
  const sum = summarise(cases);
  const reads = times.filter((t) => t.seconds > 0 && t.untouched).map((t) => t.seconds);
  const open = cases.filter((c) => c.status !== "decided");
  const holders = Map.groupBy(open, (c) => rowFor(c, "compliance").title);
  const outcomes = Map.groupBy(cases, (c) => rowFor(c, "compliance").outcome);
  const count = (key: "quote" | "refer" | "decline" | "hold") => outcomes.get(key)?.length ?? 0;
  const files = cases.map((file) => ({ file, row: rowFor(file, "compliance"), hours: hoursOpen(file), time: times.find((t) => t.id === file.id) })).toSorted((a, b) => b.hours - a.hours);
  const longest = Math.max(...files.map((f) => f.hours), 0.01);

  return (
    <div className="stagger mt-7 space-y-10">
      <Figures items={[
        { icon: Timer, hue: "cyan", name: "Time to decision", value: sum.medianDecision === null ? "None yet" : workingTime(sum.medianDecision), note: sum.decided ? `Median of ${sum.decided} decided` : "Starts with the first decision", about: `From arrival to a person's decision. ${HOURS}` },
        { icon: Hourglass, hue: "violet", name: "Oldest open file", value: sum.oldest ? workingTime(sum.oldestHours) : "None", note: sum.oldest?.data.insured ?? "Nothing is open", about: HOURS },
        { icon: MailCheck, hue: "lime", name: "Broker waits avoided", value: String(sum.avoided.length), note: sum.avoided.length === 1 ? sum.avoided[0].data.insured : sum.avoided.length ? "Missing details that change nothing" : "No harmless gaps right now", about: "Files that went to a decision maker with a detail still missing, because Iris tested it and no answer changes the outcome." },
        { icon: BookOpenCheck, hue: "indigo", name: "Iris prepares a file in", value: reads.length ? seconds(Math.round(median(reads))) : "None yet", note: `Median of ${reads.length} real runs`, about: "How long the agents took to read the documents, test the gaps and write the brief." },
      ]} />

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Card title="Open files, by who has them">
          <Bars unit="file" rows={[...holders].map(([name, list]) => ({ name, count: list.length, color: "var(--brand)" })).toSorted((a, b) => b.count - a.count)} />
        </Card>
        <Card title="What Iris recommends" about="Every file in this workspace. Iris gives no recommendation while a missing detail could change it.">
          <Bars unit="file" rows={[
            ...(["quote", "refer", "decline"] as const).map((a) => ({ name: ACTION_LABEL[a], count: count(a), color: `var(--${a})`, icon: OUTCOME_ICON[a] })),
            { name: "On hold", count: count("hold"), color: "var(--person)", icon: HOLD_ICON },
          ]} />
        </Card>
      </div>

      <section className="overflow-hidden rounded-xl bg-white shadow-lift">
        <h2 className="flex items-center gap-1.5 px-5 pt-5 pb-4 text-[15px] leading-5 font-semibold tracking-[-0.01em]">Every file <About about="every file">{HOURS} Sample files are given their arrival time when you first open Iris.</About></h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Every file">
          <table className="w-full min-w-[760px] text-left text-sm tabular-nums">
            <thead className="border-y bg-paper text-[13px] text-soft"><tr>{["Submission", "Now with", "Iris took", "First reply", "Working hours"].map((h) => <th key={h} className="h-10 px-5 font-normal">{h}</th>)}</tr></thead>
            <tbody className="stagger">
              {files.map(({ file, row, hours, time }) => (
                <tr key={file.id} className="border-b transition-colors last:border-b-0 hover:bg-paper">
                  <td className="h-12 px-5 font-medium"><Link href={`/cases/${file.id}?tab=record`} prefetch={false} className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">{file.data.insured}</Link></td>
                  <td className="px-5">{file.decision ? <Tag tone={file.decision.action} icon={OUTCOME_ICON[file.decision.action]}>{row.title}</Tag> : row.title}</td>
                  <td className="px-5">{time?.seconds ? seconds(time.seconds) : "Working"}</td>
                  <td className="px-5">{time?.firstReply ? workingTime(workingHours(time.arrived, time.firstReply)) : <span className="text-soft">Not yet</span>}</td>
                  <td className="w-[32%] px-5"><span className="flex items-center gap-3"><span className="h-2 flex-1 rounded-full bg-secondary" aria-hidden="true"><span className="grow-x block h-full rounded-full" style={{ width: `${(hours / longest) * 100}%`, background: file.decision ? "#a8a29e" : "var(--brand)" }} /></span><span className="w-[92px] shrink-0 text-right">{workingTime(hours)}</span></span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

const COMPLETE = "#4547e8";
const MISSING = "#0891b2";

/** An invented month, to show what the same view says once there is volume. */
function Month() {
  const month = simulatedMonth();
  const complete = month.filter((m) => m.complete);
  const missing = month.filter((m) => !m.complete);
  const total = (m: Timeline) => workingHours(m.arrived, m.decided);
  const replies = month.map((m) => workingHours(m.arrived, m.requested ?? m.decided));
  const decisions = complete.map(total);
  const afterReply = missing.map((m) => workingHours(m.replied!, m.decided));
  const tail = (list: number[]) => `9 in 10 within ${workingTime(percentile(list, 0.9)!)}`;
  const groups = [complete, missing];
  const average = (hours: (m: Timeline) => number) => groups.map((g) => mean(g.map(hours)));
  const LAST = 5;
  const day = (m: Timeline) => Math.min(LAST, Math.max(1, Math.ceil(total(m) / HOURS_PER_DAY)));

  return (
    <section className="mt-20 space-y-10">
      <header className="mb-6">
        <h2 className="flex flex-wrap items-center gap-2.5 text-[20px] leading-7 font-semibold tracking-[-0.02em]">A month at full volume <Tag icon={FlaskConical}>Simulated</Tag></h2>
        <p className="mt-1 text-sm text-soft">{SIMULATED.count} invented submissions. It shows the view, not a result.</p>
      </header>
      <Figures items={[
        { icon: Send, hue: "indigo", name: "First reply", value: workingTime(median(replies)), note: tail(replies), about: `Median for every file. A request for missing details counts as a reply. ${HOURS}` },
        { icon: Timer, hue: "cyan", name: "Decide a complete file", value: workingTime(median(decisions)), note: tail(decisions), about: `Median from arrival to a decision, when nothing was missing. ${HOURS}` },
        { icon: Reply, hue: "violet", name: "Decide after a reply", value: workingTime(median(afterReply)), note: tail(afterReply), about: "Median for files that were missing something, from the broker's answer to the decision." },
        { icon: CalendarCheck, hue: "emerald", name: "Decided the same day", value: `${Math.round((decisions.filter((h) => h <= HOURS_PER_DAY).length / decisions.length) * 100)}%`, note: "Of complete files", about: "Decided within eight working hours of arriving. This is Tarnfield's goal for complete files." },
      ]} />
      <Reveal className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Card title="Where a file waits (simulated)" about="Average working hours per file.">
          <Split say={workingTime} groups={["Complete files", "Missing something"]} parts={[
            { name: "Iris", color: "#4547e8", values: average((m) => workingHours(m.arrived, m.prepared)) },
            { name: "Assistant", color: "#0891b2", values: average((m) => (m.requested ? workingHours(m.prepared, m.requested) : 0)) },
            { name: "Broker", color: "#db2777", values: average((m) => (m.requested ? workingHours(m.requested, m.replied!) : 0)) },
            { name: "Underwriter", color: "#7c3aed", values: average((m) => workingHours(m.replied ?? m.prepared, m.decided)) },
          ]} />
        </Card>
        <Card title="Working days to a decision (simulated)" about="A working day is eight working hours.">
          <Columns series={[{ name: "Complete files", color: COMPLETE }, { name: "Missing something", color: MISSING }]}
            columns={Array.from({ length: LAST }, (_, i) => ({ name: i + 1 === LAST ? `${LAST}+ days` : i ? `${i + 1} days` : "1 day", counts: groups.map((g) => g.filter((m) => day(m) === i + 1).length) }))} />
        </Card>
      </Reveal>
    </section>
  );
}

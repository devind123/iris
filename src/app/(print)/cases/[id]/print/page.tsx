import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/case/print-button";
import type { Check } from "@/engine/assess";
import { ACTION_LABEL, day, money, time } from "@/lib/format";
import { sayLimits } from "@/lib/limits";
import { PEOPLE } from "@/lib/people";
import { session } from "@/server/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ store, workspace }, { id }] = await Promise.all([session(), params]);
  return { title: `Case record, ${(await store.getCase(workspace, id))?.data.insured ?? "not found"}` };
}

/** Each rule's result with its figures. A failed rule can still have a limit that passed. */
function result(c: Check) {
  const say = (ok: boolean) => sayLimits(c.limits.filter((l) => l.ok === ok));
  const failed = say(false);
  const passed = say(true);
  if (c.status !== "fired") return `${RULE[c.status]}${passed || c.detail ? `: ${passed || c.detail}` : ""}`;
  return `Failed${failed ? `: ${failed}` : ""}${passed ? `. Passed: ${passed}` : ""}`;
}

const STATUS = { matched: "Matches the document", confirmed: "Confirmed by a person", unverified: "Unverified", missing: "Missing" };
const RULE = { clear: "Passed", fired: "Failed", open: "Not known", na: "Doesn't apply" };
const RESULT = { blocking: "Held the file", non_blocking: "Asked for, held nothing up", not_needed: "Not needed" };

/** The whole case on paper, for a regulator or internal audit. */
export default async function PrintPage({ params }: Props) {
  const [{ store, workspace }, { id }] = await Promise.all([session(), params]);
  const [file, thread, events] = await Promise.all([store.getCase(workspace, id), store.listThread(workspace, id), store.listEvents(workspace, id)]);
  if (!file) notFound();
  const { data, decision } = file;
  const a = data.assessment;
  return (
    <main className="mx-auto max-w-[820px] bg-white px-6 py-10 text-[14px] md:my-8 md:px-12 md:shadow-lift print:m-0 print:max-w-none print:p-0 print:shadow-none">
      <div className="mb-8 flex items-center justify-between print:hidden">
        <Link href={`/cases/${file.id}?tab=record`} className="flex items-center gap-1.5 text-soft hover:text-ink"><ArrowLeft className="size-4" />Back to the case</Link>
        <PrintButton />
      </div>
      <header className="border-b pb-5">
        <p className="text-soft">Tarnfield Commercial Insurance, case record</p>
        <h1 className="mt-1 text-[28px] tracking-[-0.03em]">{data.insured}</h1>
        <p className="mt-1 text-soft">Reference {file.id}. Received {time(file.receivedAt)} ET from {data.broker.contact}, {data.broker.firm}. {a ? `${money(data.tiv)} insured. ` : ""}Printed {time(new Date())} ET.</p>
      </header>

      <Part title="Decision">
        {decision ? <p><strong className="font-medium">{ACTION_LABEL[decision.action]}</strong>, by {decision.by}, {PEOPLE[decision.role].title}, on {time(new Date(decision.at))} ET.<br />Reason: {decision.reason}</p> : <p>Not decided yet.</p>}
      </Part>
      {a ? (
        <>
          <Part title="Recommendation">
            <p>{a.recommendation ? `${ACTION_LABEL[a.recommendation.action]}. ${a.recommendation.reason}` : "None. A missing detail decided the outcome, so Iris did not guess."}</p>
            <p className="mt-1 text-soft">Worked out by rules in code, not by AI. Appetite guide version {a.rulesVersion}, written for this demo.</p>
          </Part>
          <Part title="Rules checked">
            <Table head={["Rule", "Result"]} rows={a.checks.map((c) => [c.label, result(c)])} />
          </Part>
          <Part title="Missing or unclear details, and whether they mattered">
            {a.gaps.length ? <Table head={["Detail", "Result", "What the test found"]} rows={a.gaps.map((g) => [`${g.field}${g.subject ? `, ${g.subject}` : ""}`, RESULT[g.result], g.finding])} /> : <p>None.</p>}
          </Part>
          <Part title="Information used">
            <Table head={["Field", "Value", "Status", "Source"]} rows={data.entry.map((f) => [f.label, f.value ?? "Not known", STATUS[f.status], f.source?.where ?? ""])} />
            {Object.entries(data.settled).length ? <p className="mt-2 text-soft">Settled by people: {Object.entries(data.settled).map(([gap, how]) => `${gap.split(".").at(-1)} (${how})`).join(", ")}.</p> : null}
            {data.notices.length || data.insight ? <ul className="mt-3 list-disc pl-5">{[...(data.insight ? [{ ...data.insight, why: null }] : []), ...data.notices].map((n) => <li key={n.text}>{n.text} {n.why} {n.sources.length ? `(${n.sources.map((x) => x.where).join("; ")})` : ""}</li>)}</ul> : null}
          </Part>
        </>
      ) : null}
      <Part title="Emails">
        {thread.map((m) => <div key={m.id} className="mb-4 break-inside-avoid border-l-2 pl-4"><p className="text-soft">{time(m.at)} ET, {m.sender} to {m.recipient}</p><p className="font-medium">{m.subject}</p><p className="mt-1 whitespace-pre-line">{m.body}</p>{m.attachments.length ? <p className="mt-1 text-soft">Attached: {m.attachments.join(", ")}</p> : null}</div>)}
      </Part>
      <Part title="Everything that happened">
        <Table head={["When (ET)", "Who", "What"]} rows={events.map((e) => [time(e.at), e.actor, `${e.title}${e.detail ? `. ${e.detail}` : ""}`])} />
        <p className="mt-3 text-soft">These entries can be added to but never changed or removed. The start date is {data.startDate ? day(data.startDate) : "not known"}.</p>
      </Part>
    </main>
  );
}

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="mt-7"><h2 className="mb-2 text-[16px] tracking-[-0.015em]">{title}</h2>{children}</section>;
const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <table className="w-full border-collapse text-left text-[13px]">
    <thead><tr>{head.map((h) => <th key={h} className="border-b py-1.5 pr-4 font-normal text-soft">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i} className="break-inside-avoid">{r.map((c, j) => <td key={j} className={`border-b py-1.5 pr-4 align-top ${/^[A-Z][a-z]{2} \d+, \d+:\d\d/.test(c) ? "whitespace-nowrap" : ""}`}>{c}</td>)}</tr>)}</tbody>
  </table>
);

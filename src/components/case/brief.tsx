"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useTransition } from "react";
import { switchRole } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { ACTION_LABEL } from "@/lib/format";
import { PEOPLE } from "@/lib/people";
import type { Role, SourceRef } from "@/lib/types";
import type { CaseFile } from "./case-view";
import { Checks } from "./checks";
import { DecisionPanel } from "./decision-panel";
import { GapSweep } from "./gap-sweep";
import { SourceLink } from "./source-link";
import { TaskCard } from "./task-card";

type Props = { file: CaseFile; role: Role; selected: SourceRef | null; onSource: (ref: SourceRef) => void; onEmails: () => void; brokerLink: string | null };

export function Brief({ file, role, selected, onSource, onEmails, brokerLink }: Props) {
  const { data, status } = file;
  const { recommendation, gaps, checks, rulesVersion } = data.assessment!;
  const unneeded = gaps.filter((g) => g.result === "not_needed");
  const holding = gaps.filter((g) => g.result === "blocking").length;
  const unverified = data.entry.filter((f) => f.status === "unverified").length;
  return (
    <div className="space-y-12 pb-16">
      <section>
        <h2 className="text-[26px] leading-tight tracking-[-0.03em]">
          {status === "decided" && file.decision ? `Decided: ${ACTION_LABEL[file.decision.action].toLowerCase()}`
            : recommendation ? `Recommended: ${ACTION_LABEL[recommendation.action].toLowerCase()}`
            : "No recommendation yet"}
        </h2>
        <p className="mt-1.5 text-soft">
          {status === "decided" && recommendation ? `Iris recommended ${ACTION_LABEL[recommendation.action].toLowerCase()}. ` : ""}
          {recommendation?.reason ?? `${holding === 1 ? "One missing detail decides" : `${holding} missing details decide`} the outcome, so Iris is not guessing.`}
          {unverified && status === "ready" ? ` ${unverified === 1 ? "One value is" : `${unverified} values are`} unverified.` : ""}
        </p>
        {data.summary ? <p className="mt-4 max-w-[64ch]">{data.summary}</p> : null}
        {status === "ready" || status === "decided" ? <DecisionPanel file={file} role={role} />
          : data.tasks.length ? data.tasks.map((t) => <TaskCard key={t.gap} id={file.id} task={t} role={role} onSource={onSource} />)
          : <Blocked file={file} role={role} onEmails={onEmails} brokerLink={brokerLink} />}
      </section>

      {data.notices.length ? (
        <section>
          <h2 className="mb-3 text-lg tracking-[-0.02em]">Worth knowing</h2>
          <ul className="border-t">{data.notices.map((n) => <li key={n.text} className="border-b py-3"><SourceLink source={n.source} selected={selected} onSource={onSource}>{n.text}</SourceLink></li>)}</ul>
        </section>
      ) : null}

      {gaps.length ? (
        <section>
          <h2 className="mb-4 text-lg tracking-[-0.02em]">What&apos;s missing, and whether it matters</h2>
          <div className="space-y-4">{gaps.filter((g) => g.result !== "not_needed").map((gap) => <GapSweep key={gap.id} gap={gap} />)}</div>
          {unneeded.length ? <p className="mt-4 text-sm text-soft">Also unknown, but it can&apos;t change the decision and isn&apos;t needed later: {unneeded.map((g) => `${g.field.toLowerCase()}${g.subject ? ` of the ${g.subject.split(",")[0].toLowerCase()}` : ""}`).join(", ")}.</p> : null}
        </section>
      ) : null}

      <section>
        <h2 className="mb-1 text-lg tracking-[-0.02em]">Key facts</h2>
        <p className="mb-3 text-sm text-soft">Select a value to see it in the broker&apos;s document.</p>
        <dl className="border-t">
          {data.facts.map((fact) => (
            <div key={fact.id} className="grid gap-x-6 gap-y-0.5 border-b py-3 sm:grid-cols-[150px_minmax(0,1fr)]">
              <dt className="text-soft">{fact.label}</dt>
              <dd>
                <SourceLink source={fact.source} selected={selected} onSource={onSource}>{fact.value}</SourceLink>
                {fact.note ? <span className="block text-sm text-soft">{fact.note}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <Checks checks={checks} version={rulesVersion} />
    </div>
  );
}

function Blocked({ file, role, onEmails, brokerLink }: { file: CaseFile; role: Role; onEmails: () => void; brokerLink: string | null }) {
  const [pending, start] = useTransition();
  const waiting = file.status === "waiting_broker";
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-lift">
      <p className="max-w-[62ch]">
        {waiting ? `The request is with ${file.data.broker.firm}. The file moves on when they reply.`
          : role === "assistant" ? "A request to the broker is drafted and ready for you to approve."
          : "A request to the broker is drafted. An assistant needs to approve it."}
      </p>
      {waiting ? (brokerLink ? <a href={brokerLink} target="_blank" className={buttonVariants({ variant: "outline", size: "lg", className: "px-4" })}>Answer as the broker <ArrowUpRight /></a> : null) : role === "assistant"
        ? <Button size="lg" className="px-4" onClick={onEmails}>Review the request <ArrowRight /></Button>
        : <Button size="lg" variant="outline" disabled={pending} onClick={() => start(() => switchRole("assistant"))}>View as {PEOPLE.assistant.name}, assistant</Button>}
    </div>
  );
}

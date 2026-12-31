"use client";

import { FileSpreadsheet, FileText, Info } from "lucide-react";
import { useTransition } from "react";
import { switchRole } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tile } from "@/components/ui/tile";
import { ACTION_LABEL } from "@/lib/format";
import { HOLD_ICON, OUTCOME_TILE } from "@/lib/icons";
import { PEOPLE } from "@/lib/people";
import type { Role, SourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile, NextFile } from "./case-view";
import { Checks } from "./checks";
import { DecisionPanel } from "./decision-panel";
import { GapSweep } from "./gap-sweep";
import { SourceLink } from "./source-link";
import { TaskCard } from "./task-card";

type Props = { file: CaseFile; role: Role; next: NextFile; selected: SourceRef | null; onSource: (ref: SourceRef) => void; onEmails: () => void; brokerLink: string | null };

export function Brief({ file, role, next, selected, onSource, onEmails, brokerLink }: Props) {
  const { data, status } = file;
  const { recommendation, gaps, checks, rulesVersion } = data.assessment!;
  const unneeded = gaps.filter((g) => g.result === "not_needed");
  const holding = gaps.filter((g) => g.result === "blocking").length;
  const unverified = data.entry.filter((f) => f.status === "unverified").length;
  const verdict = status === "decided" && file.decision ? file.decision.action : recommendation?.action;
  return (
    <div className="space-y-12 pb-16">
      <section>
        <div className="overflow-hidden rounded-xl bg-white shadow-lift">
          <div className="flex gap-4 p-5">
            {verdict ? <Tile {...OUTCOME_TILE[verdict]} /> : <Tile icon={HOLD_ICON} hue="yellow" />}
            <div className="min-w-0 flex-1">
              <h2 className="text-[22px] leading-10 font-semibold tracking-[-0.02em]">
                {status === "decided" && file.decision ? `Decided: ${ACTION_LABEL[file.decision.action].toLowerCase()}`
                  : recommendation ? `Recommended: ${ACTION_LABEL[recommendation.action].toLowerCase()}`
                  : "No recommendation yet"}
              </h2>
              <p>
                {status === "decided" && recommendation ? `Iris recommended ${ACTION_LABEL[recommendation.action].toLowerCase()}. ` : ""}
                {recommendation?.reason ?? `${holding === 1 ? "One missing detail decides" : `${holding} missing details decide`} the outcome, so Iris is not guessing.`}
                {unverified && status === "ready" ? ` ${unverified === 1 ? "One value is" : `${unverified} values are`} unverified.` : ""}
              </p>
              {data.summary ? <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-soft">{data.summary}</p> : null}
            </div>
          </div>
          {status === "ready" || status === "decided" ? <DecisionPanel file={file} role={role} next={next} />
            : data.tasks.length ? null : <Blocked file={file} role={role} onEmails={onEmails} brokerLink={brokerLink} />}
        </div>
        {status === "ready" || status === "decided" ? null : data.tasks.map((t) => <TaskCard key={t.gap} id={file.id} task={t} role={role} onSource={onSource} />)}
      </section>

      {data.notices.length ? (
        <section>
          <h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em]">Worth knowing</h2>
          <ul className="overflow-hidden rounded-xl bg-white shadow-lift">{data.notices.map((n) => <li key={n.text} className="flex gap-3 border-b px-4 py-3.5 last:border-b-0"><Tile icon={Info} hue="indigo" className="size-7 rounded-md [&>svg]:size-4" /><span className="min-w-0 flex-1"><SourceLink source={n.source} selected={selected} onSource={onSource}>{n.text}</SourceLink></span></li>)}</ul>
        </section>
      ) : null}

      {gaps.length ? (
        <section>
          <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.015em]">What&apos;s missing, and whether it matters</h2>
          <div className="space-y-4">{gaps.filter((g) => g.result !== "not_needed").map((gap) => <GapSweep key={gap.id} gap={gap} />)}</div>
          {unneeded.length ? <p className="mt-4 text-sm text-soft">Also unknown, but it can&apos;t change the decision and isn&apos;t needed later: {unneeded.map((g) => `${g.field.toLowerCase()}${g.subject ? ` of the ${g.subject.split(",")[0].toLowerCase()}` : ""}`).join(", ")}.</p> : null}
        </section>
      ) : null}

      <section>
        <h2 className="mb-1 text-[17px] font-semibold tracking-[-0.015em]">Key facts</h2>
        <p className="mb-3 text-sm text-soft">Read from what {data.broker.firm} sent. Select one to see it in the document.</p>
        <ul className="overflow-hidden rounded-xl bg-white shadow-lift">
          {data.facts.map((fact) => {
            const { source } = fact;
            const on = Boolean(source && selected && source.doc === selected.doc && source.key === selected.key);
            const file = data.documents.find((d) => d.id === source?.doc);
            const Icon = file?.kind === "sheet" ? FileSpreadsheet : FileText;
            return (
              <li key={fact.id} className="border-b last:border-b-0">
                <button type="button" disabled={!source} aria-pressed={on} onClick={() => source && onSource(source)}
                  className={cn("grid w-full items-center gap-x-6 gap-y-1 px-4 py-3 text-left transition-colors enabled:cursor-pointer enabled:hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:grid-cols-[140px_minmax(0,1fr)_auto]", on && "bg-brand-tint enabled:hover:bg-brand-tint")}>
                  <span className="text-sm text-soft">{fact.label}</span>
                  <span><span className="font-medium tabular-nums">{fact.value}</span>{fact.note ? <span className="block text-sm text-soft">{fact.note}</span> : null}</span>
                  {file ? <span className="flex items-center gap-1.5 text-[13px] text-soft"><Icon className={cn("size-3.5", file.kind === "sheet" ? "text-[#047857]" : "text-[#c2410c]")} strokeWidth={1.75} aria-hidden="true" />{file.name}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <Checks checks={checks} version={rulesVersion} />
    </div>
  );
}

function Blocked({ file, role, onEmails, brokerLink }: { file: CaseFile; role: Role; onEmails: () => void; brokerLink: string | null }) {
  const [pending, start] = useTransition();
  const waiting = file.status === "waiting_broker";
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t bg-paper p-5">
      <p className="max-w-[62ch]">
        {waiting ? `The request is with ${file.data.broker.firm}. The file moves on when they reply.`
          : role === "assistant" ? "A request to the broker is drafted and ready for you to approve."
          : "A request to the broker is drafted. An assistant needs to approve it."}
      </p>
      {waiting ? (brokerLink ? <a href={brokerLink} target="_blank" className={buttonVariants({ variant: "outline", size: "lg", className: "px-4" })}>Answer as the broker</a> : null) : role === "assistant"
        ? <Button size="lg" className="px-4" onClick={onEmails}>Review the request</Button>
        : <Button size="lg" variant="outline" disabled={pending} onClick={() => start(() => switchRole("assistant"))}>View as {PEOPLE.assistant.name}, assistant</Button>}
    </div>
  );
}

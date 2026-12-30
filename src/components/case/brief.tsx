"use client";

import { ArrowRight, ArrowUpRight, CirclePause, Eye, Hourglass, TriangleAlert } from "lucide-react";
import { useTransition } from "react";
import { switchRole } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";
import { Tag } from "@/components/ui/tag";
import { LIMITS } from "@/lib/authority";
import { ACTION_LABEL, money } from "@/lib/format";
import { OUTCOME_ICON } from "@/lib/icons";
import { PEOPLE } from "@/lib/people";
import type { Role, SourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";
import { Checks } from "./checks";
import { DecisionPanel } from "./decision-panel";
import { Facts } from "./facts";
import { GapSweep } from "./gap-sweep";
import { TaskCard } from "./task-card";

type Props = { file: CaseFile; role: Role; selected: SourceRef | null; onSource: (ref: SourceRef) => void; onEmails: () => void; brokerLink: string | null };

const BAND = { quote: "bg-[linear-gradient(100deg,#d9efe2,#f0f8f3)]", refer: "bg-[linear-gradient(100deg,#d6e7f9,#eff6fd)]", decline: "bg-[linear-gradient(100deg,#f3dcd8,#fbf1ef)]", hold: "bg-[linear-gradient(100deg,#ffe3d6,#fff5f0)]", wait: "bg-[linear-gradient(100deg,#ece9e4,#f8f7f5)]" };

export function Brief({ file, role, selected, onSource, onEmails, brokerLink }: Props) {
  const { data, status } = file;
  const { recommendation, gaps, checks, rulesVersion } = data.assessment!;
  const unneeded = gaps.filter((g) => g.result === "not_needed");
  const shown = gaps.filter((g) => g.result !== "not_needed");
  const holding = gaps.filter((g) => g.result === "blocking").length;
  const unverified = data.entry.filter((f) => f.status === "unverified").length;
  const decided = file.decision;
  // Once a person has decided, their decision takes over from the recommendation.
  const rec = decided?.action ?? recommendation?.action;
  const waiting = status === "waiting_broker";
  const limit = LIMITS[file.route];
  return (
    <div className="space-y-9 pb-14">
      <section className="overflow-hidden rounded-2xl bg-white shadow-lift">
        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-5 md:px-6", BAND[rec ?? (waiting ? "wait" : "hold")])}>
          <IconTile icon={rec ? OUTCOME_ICON[rec] : waiting ? Hourglass : CirclePause} tone={rec ?? (waiting ? "plain" : "person")} size="lg" />
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="text-[24px] leading-tight font-semibold tracking-[-0.03em]">{decided ? "Decided: " : rec ? "Iris recommends: " : ""}{rec ? ACTION_LABEL[rec].toLowerCase() : waiting ? "Waiting for the broker" : "No recommendation yet"}</h2>
            <p className="mt-1 text-[15px] text-ink/80">{decided && recommendation ? `Iris recommended ${ACTION_LABEL[recommendation.action].toLowerCase()}. ` : ""}{recommendation?.reason ?? `${holding === 1 ? "One missing detail decides" : `${holding} missing details decide`} the outcome, so Iris is not guessing.`}</p>
          </div>
          {rec ? (
            <div className="flex flex-col items-start gap-1.5 sm:items-end">
              <Tag className="bg-white/75">{Number.isFinite(limit) ? `${money(data.tiv)} of ${money(limit)} authority` : "Above $50M, CUO only"}</Tag>
              {unverified ? <Tag className="bg-white/75" icon={Eye}>{unverified} unverified</Tag> : null}
            </div>
          ) : null}
        </div>
        <div className="space-y-6 px-5 py-6 md:px-6">
          {data.summary ? <p className="max-w-[72ch] text-[15px] leading-relaxed">{data.summary}</p> : null}
          {status === "ready" || status === "decided" ? <DecisionPanel file={file} role={role} />
            : data.tasks.length ? data.tasks.map((t) => <TaskCard key={t.gap} id={file.id} task={t} role={role} onSource={onSource} />)
            : <Blocked file={file} role={role} onEmails={onEmails} brokerLink={brokerLink} />}
        </div>
      </section>

      {data.notices.length ? (
        <section className="space-y-2.5" aria-label="Worth knowing">
          {data.notices.map((n) => (
            <div key={n.text} className="flex items-center gap-3.5 rounded-xl bg-white p-3.5 pr-4 shadow-[0_0_0_1px_var(--line)]">
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-decline-tint text-decline" aria-hidden="true"><TriangleAlert className="size-[18px]" strokeWidth={1.9} /></span>
              <p className="flex-1 text-[15px] leading-snug">{n.text}</p>
              {n.source ? <Button variant="outline" className="h-8" onClick={() => onSource(n.source!)}>Show me</Button> : null}
            </div>
          ))}
        </section>
      ) : null}

      {shown.length ? (
        <section>
          <h2 className="mb-3 text-lg font-medium tracking-[-0.02em]">What&apos;s missing, and whether it matters</h2>
          <div className="space-y-3">{shown.map((gap) => <GapSweep key={gap.id} gap={gap} />)}</div>
          {unneeded.length ? <p className="mt-3 text-[13px] text-soft">Also unknown, but it can&apos;t change the decision and isn&apos;t needed later: {unneeded.map((g) => `${g.field.toLowerCase()}${g.subject ? ` of the ${g.subject.split(",")[0].toLowerCase()}` : ""}`).join(", ")}.</p> : null}
        </section>
      ) : null}

      <section>
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3"><h2 className="text-lg font-medium tracking-[-0.02em]">Key facts</h2><p className="text-[13px] text-soft">Select one to see it in the broker&apos;s document</p></div>
        <Facts file={file} selected={selected} onSource={onSource} />
      </section>

      <Checks checks={checks} version={rulesVersion} />
    </div>
  );
}

function Blocked({ file, role, onEmails, brokerLink }: { file: CaseFile; role: Role; onEmails: () => void; brokerLink: string | null }) {
  const [pending, start] = useTransition();
  const waiting = file.status === "waiting_broker";
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="max-w-[52ch] text-[15px]">
        {waiting ? `The question is with ${file.data.broker.firm}. The file moves on when they reply.`
          : role === "assistant" ? "A question to the broker is drafted and ready for you to approve."
          : "A question to the broker is drafted. An assistant needs to approve it."}
      </p>
      {waiting ? (brokerLink ? <a href={brokerLink} target="_blank" className={cn(buttonVariants(), "h-10 bg-navy px-4 hover:bg-[#0a4f94]")}>Answer as the broker <ArrowUpRight /></a> : null) : role === "assistant"
        ? <Button className="h-10 bg-navy px-4 hover:bg-[#0a4f94]" onClick={onEmails}>Review the question <ArrowRight /></Button>
        : <Button variant="outline" className="h-10 px-4" disabled={pending} onClick={() => start(() => switchRole("assistant"))}>View as {PEOPLE.assistant.name}, assistant<ArrowRight /></Button>}
    </div>
  );
}

"use client";

import { Check, FileSpreadsheet, FileText, Info, Mail, Repeat2, X, type LucideIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { switchRole } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Slide } from "@/components/ui/slide";
import { Tile } from "@/components/ui/tile";
import { About } from "@/components/ui/tip";
import type { Gap } from "@/engine/assess";
import { ACTION_LABEL } from "@/lib/format";
import { HOLD_ICON, OUTCOME_TILE } from "@/lib/icons";
import { PEOPLE } from "@/lib/people";
import { limitsBehind, type Limit } from "@/lib/limits";
import { sameRef } from "@/lib/source";
import type { CaseData, Doc, Role, SourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile, NextFile } from "./case-view";
import { Checks } from "./checks";
import { DecisionPanel } from "./decision-panel";
import { GapSweep } from "./gap-sweep";
import { TaskCard } from "./task-card";

type Props = { file: CaseFile; role: Role; next: NextFile; selected: SourceRef | null; onSource: (ref: SourceRef) => void; onEmails: () => void; brokerLink: string | null };

export function Brief({ file, role, next, selected, onSource, onEmails, brokerLink }: Props) {
  const { data, status } = file;
  const { recommendation, gaps, checks, rulesVersion } = data.assessment!;
  const unneeded = gaps.filter((g) => g.result === "not_needed");
  const holding = gaps.filter((g) => g.result === "blocking").length;
  const unverified = data.entry.filter((f) => f.status === "unverified").length;
  const verdict = status === "decided" && file.decision ? file.decision.action : recommendation?.action;
  const { failed, passed } = limitsBehind(checks);
  const shown = gaps.filter((g) => g.result !== "not_needed");
  const deciding = status === "ready" || status === "decided";
  return (
    <div className="stagger space-y-12 pb-16">
      <section>
        <div className="flex gap-4">
          {verdict ? <Tile key={`${status}${verdict}`} {...OUTCOME_TILE[verdict]} className="pop" /> : <Tile icon={HOLD_ICON} hue={status === "waiting_broker" ? "neutral" : "yellow"} />}
          <div className="min-w-0 flex-1">
            <h2 className="text-[24px] leading-10 font-semibold tracking-[-0.025em]">
              {status === "decided" && file.decision ? `Decided: ${ACTION_LABEL[file.decision.action].toLowerCase()}`
                : recommendation ? `Recommended: ${ACTION_LABEL[recommendation.action].toLowerCase()}`
                : "No recommendation yet"}
            </h2>
            <p>
              {status === "decided" && recommendation ? `Iris recommended ${ACTION_LABEL[recommendation.action].toLowerCase()}. ` : ""}
              {recommendation ? (failed.length ? recommendation.short : recommendation.reason) : `${holding === 1 ? "One missing detail decides" : `${holding} missing details decide`} the outcome.`}
              {unverified && status === "ready" ? ` ${unverified === 1 ? "One value is" : `${unverified} values are`} unverified.` : ""}
            </p>
            {data.summary ? <Summary text={data.summary} /> : null}
            {shown.length ? null : <p className="mt-3 flex gap-2 text-[15px]"><Check className="mt-1 size-4 shrink-0 text-quote" strokeWidth={2.25} aria-hidden="true" /><span>No open gaps.{unneeded.length ? <span className="text-soft"> Unknown but not needed: {list(unneeded)}.</span> : null}</span></p>}
          </div>
        </div>
        {failed.length ? <Limits failed={failed} passed={passed} /> : null}
      </section>

      {data.insight || data.notices.length ? (
        <Section title="Worth knowing">
          <ul className="space-y-5">
            {data.insight ? <Note icon={Repeat2} text={data.insight.text} why={null} sources={data.insight.sources} {...{ data, selected, onSource }} /> : null}
            {data.notices.map((n) => <Note key={n.text} icon={Info} text={n.text} why={n.gap && data.settled[n.gap] ? `Settled since. ${data.settled[n.gap]}.` : n.why} sources={n.sources} {...{ data, selected, onSource }} />)}
          </ul>
        </Section>
      ) : null}

      {shown.length ? (
        <Section title="Open gaps">
          <div className="space-y-4">{shown.map((gap) => <GapSweep key={gap.id} gap={gap} />)}</div>
          {unneeded.length ? <p className="mt-5 text-sm text-soft">Unknown but not needed: {list(unneeded)}.</p> : null}
        </Section>
      ) : null}

      {deciding ? <DecisionPanel file={file} role={role} next={next} />
        : data.tasks.length ? <Section title="To check"><div className="space-y-8">{data.tasks.map((t) => <TaskCard key={t.gap} id={file.id} task={t} role={role} onSource={onSource} />)}</div></Section>
        : <Blocked file={file} role={role} onEmails={onEmails} brokerLink={brokerLink} />}

      <Section title="Key facts" aside="Select one to see its source">
        <ul className="-mx-3 -mt-1 grid gap-y-1 sm:grid-cols-2">
          {data.facts.map((fact) => {
            const { source } = fact;
            const on = Boolean(sameRef(source, selected));
            const file = data.documents.find((d) => d.id === source?.doc);
            const Icon = docIcon(file);
            return (
              <li key={fact.id}>
                <button type="button" disabled={!source} aria-pressed={on} onClick={() => source && onSource(source)}
                  className={cn("relative isolate flex h-full w-full flex-col items-start rounded-lg px-3 py-2.5 text-left transition-colors enabled:cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand", !on && "enabled:hover:bg-paper")}>
                  {on ? <Slide id="fact-here" className="rounded-lg bg-brand-tint" /> : null}
                  <span className="text-sm text-soft">{fact.label}</span>
                  <span className="mt-0.5"><span className="font-medium tabular-nums">{fact.value}</span>{fact.note ? <span className="block text-sm text-soft">{fact.note}</span> : null}</span>
                  {file ? <span className="mt-1 flex items-center gap-1.5 text-[13px] text-soft"><Icon className={cn("size-3.5", file.kind === "sheet" ? "text-[#047857]" : "text-[#c2410c]")} strokeWidth={1.75} aria-hidden="true" />{file.name}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </Section>

      <Checks checks={checks} version={rulesVersion} />
    </div>
  );
}

const docIcon = (doc: Doc | undefined) => (doc?.kind === "sheet" ? FileSpreadsheet : doc?.kind === "email" ? Mail : FileText);
const list = (gaps: Gap[]) => gaps.map((g) => `${g.field.toLowerCase()}${g.subject ? ` of the ${g.subject.split(",")[0].toLowerCase()}` : ""}`).join(", ");

/** The brief writer's summary, folded to two lines when it runs long. */
function Summary({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 150;
  return (
    <div className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-soft">
      <p className={cn(long && !open && "line-clamp-2")}>{text}</p>
      {long ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-0.5 cursor-pointer rounded text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand">{open ? "Less" : "More"}</button> : null}
    </div>
  );
}

/** The limits behind the recommendation: the file's figure beside the guide's. */
function Limits({ failed, passed }: { failed: Limit[]; passed: Limit[] }) {
  return (
    <div className="mt-6 rounded-xl bg-paper px-5 py-3">
    <table className="w-full text-left text-[15px] tabular-nums">
      <thead className="text-[13px] text-soft"><tr><th className="py-2 pr-3 font-normal">Limit checked</th><th className="py-2 pr-3 font-normal">This file</th><th className="py-2 font-normal">Limit</th></tr></thead>
      <tbody>
        {[...failed, ...passed].map((l) => (
          <tr key={l.name} className="align-top">
            <th scope="row" className="py-2.5 pr-3 font-normal"><span className="flex gap-2.5">
              {l.ok ? <Check className="mt-1 size-4 shrink-0 text-quote" strokeWidth={2.25} aria-hidden="true" /> : <X className="mt-1 size-4 shrink-0 text-decline" strokeWidth={2.25} aria-hidden="true" />}
              <span><span className="sr-only">{l.ok ? "Passed: " : "Failed: "}</span>{l.name}</span></span></th>
            <td className={cn("py-2.5 pr-3 font-medium", !l.ok && "text-decline")}>{l.actual}</td>
            <td className="py-2.5 text-soft">{l.limit}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

/** One thing worth knowing, with a button for every document it rests on. */
function Note({ icon, text, why, sources, data, selected, onSource }: { icon: LucideIcon; text: string; why: string | null; sources: SourceRef[]; data: CaseData; selected: SourceRef | null; onSource: (ref: SourceRef) => void }) {
  return (
    <li className="flex gap-3">
      <Tile icon={icon} hue="indigo" className="size-7 rounded-md [&>svg]:size-4" />
      <div className="min-w-0 flex-1">
        <p>{text}{why ? <> <About about="which source Iris trusts">{why}</About></> : null}</p>
        {sources.length ? (
          <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
            {sources.map((s) => {
              const Icon = docIcon(data.documents.find((d) => d.id === s.doc));
              const on = sameRef(s, selected);
              return (
                <button key={s.doc} type="button" onClick={() => onSource(s)} aria-pressed={on}
                  className={cn("flex cursor-pointer items-center gap-1.5 rounded py-1 text-[13px] text-soft underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-brand", on && "font-medium text-brand hover:text-brand")}>
                  <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />{s.where}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </li>
  );
}

function Blocked({ file, role, onEmails, brokerLink }: { file: CaseFile; role: Role; onEmails: () => void; brokerLink: string | null }) {
  const [pending, start] = useTransition();
  const waiting = file.status === "waiting_broker";
  return (
    <Section title="Next step">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="max-w-[62ch]">
        {waiting ? `Waiting for ${file.data.broker.firm} to reply.`
          : role === "assistant" ? "A question for the broker is ready for you to approve."
          : "A question for the broker is with an assistant to approve."}
      </p>
      {waiting ? (brokerLink ? <a href={brokerLink} target="_blank" className={buttonVariants({ variant: "outline", size: "lg", className: "px-4" })}>Answer as the broker</a> : null) : role === "assistant"
        ? <Button size="lg" className="px-4" onClick={onEmails}>Review the request</Button>
        : <Button size="lg" variant="outline" disabled={pending} onClick={() => start(() => switchRole("assistant"))}>View as {PEOPLE.assistant.name}, assistant</Button>}
    </div>
    </Section>
  );
}

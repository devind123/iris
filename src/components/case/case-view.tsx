"use client";

import { ArrowLeft, Building2, CalendarDays, ClipboardList, History, Mail, MapPin, Scale, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Follow } from "@/components/shell/follow";
import { RunTag } from "@/components/shell/run-tag";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IconTile } from "@/components/ui/icon-tile";
import { day, money } from "@/lib/format";
import { businessIcon } from "@/lib/icons";
import { TABS, type Tab } from "@/lib/tabs";
import type { Case, CaseEvent, Message, Role, SourceRef } from "@/lib/types";
import { Brief } from "./brief";
import { Emails } from "./emails";
import { Entry } from "./entry";
import { Progress } from "./progress";
import { Record } from "./record";
import { SourcePanel } from "./source-panel";
import { Working } from "./working";

export type CaseFile = Omit<Case, "receivedAt">;
export type ThreadItem = Omit<Message, "at"> & { at: string };
export type RecordItem = Omit<CaseEvent, "at"> & { at: string };

type Props = { file: CaseFile; role: Role; initialTab: Tab; thread: ThreadItem[]; events: RecordItem[]; stalled: boolean };

/** Where to look first: what a person has to check, then what holds the file, then the first fact. */
const firstSource = ({ data }: CaseFile): SourceRef | null => {
  const gap = data.assessment?.gaps.toSorted((a, b) => Number(b.result === "blocking") - Number(a.result === "blocking")).find((g) => data.sources[g.id]);
  return data.tasks.find((t) => t.source)?.source ?? (gap && data.sources[gap.id]) ?? data.facts.find((f) => f.source)?.source ?? null;
};

const TAB_ICON: Record<Tab, React.ReactNode> = {
  brief: <Scale strokeWidth={1.75} />, entry: <ClipboardList strokeWidth={1.75} />, emails: <Mail strokeWidth={1.75} />, record: <History strokeWidth={1.75} />,
};

const Meta = ({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) => (
  <li className="flex items-center gap-1.5" title={label}><Icon className="size-4 shrink-0 text-refer" strokeWidth={1.75} aria-hidden="true" /><span className="sr-only">{label}: </span>{children}</li>
);

export function CaseView({ file, role, initialTab, thread, events, stalled }: Props) {
  const { data, status } = file;
  const [tab, setTab] = useState<Tab>(initialTab);
  const [picked, setPicked] = useState<SourceRef | null>(null);
  // On small screens the source covers the page, so it only opens when asked for.
  const [sheetOpen, setSheetOpen] = useState(false);
  const source = picked ?? firstSource(file);
  const show = (ref: SourceRef) => { setPicked(ref); setSheetOpen(true); };
  const working = status === "working";
  const read = data.submission !== null;

  const changeTab = (next: Tab) => {
    setTab(next);
    window.history.replaceState(null, "", next === "brief" ? `/cases/${file.id}` : `/cases/${file.id}?tab=${next}`);
  };
  const places = data.states.length > 3 ? `${data.states.length} states` : data.states.join(", ");

  return (
    <div className={read ? "xl:grid xl:h-full xl:grid-cols-[minmax(0,1fr)_minmax(420px,38%)]" : ""}>
      <Follow id={file.id} on={(working && !stalled) || status === "waiting_broker"} />
      <div className="px-5 py-6 md:px-8 xl:overflow-y-auto">
        <div className="mx-auto max-w-[940px]">
          <div className="mb-5 flex items-center justify-between gap-4">
            <Link href="/work" className="-ml-2 flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-soft transition-colors hover:bg-secondary hover:text-ink"><ArrowLeft className="size-4" />My work</Link>
            <RunTag run={data.run} />
          </div>
          <div className="flex items-start gap-4">
            <IconTile icon={businessIcon(data.business)} size="lg" className="hidden sm:grid" />
            <div className="min-w-0">
              <h1 className="text-[32px] leading-[1.1] font-medium tracking-[-0.035em] text-balance">{data.insured}</h1>
              <ul className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
                {read ? (
                  <>
                    <Meta icon={ShieldCheck} label="Insured value"><strong className="font-semibold tabular-nums">{money(data.tiv)}</strong></Meta>
                    {data.startDate ? <Meta icon={CalendarDays} label="Cover starts">{day(data.startDate)}</Meta> : null}
                    <Meta icon={MapPin} label="Locations">{data.locations} {data.locations === 1 ? "location" : "locations"}{places ? `, ${places}` : ""}</Meta>
                    {data.business ? <Meta icon={Building2} label="Business">{data.business}</Meta> : null}
                  </>
                ) : null}
                <Meta icon={Mail} label="Broker">{data.broker.firm}</Meta>
              </ul>
            </div>
          </div>
          <Progress file={file} />
          {working || status === "failed" ? <Working id={file.id} events={events} failed={status === "failed"} stalled={stalled} /> : (
            <Tabs value={tab} onValueChange={(next) => changeTab(next as Tab)} className="gap-0">
              <TabsList variant="line" className="h-11! w-full justify-start gap-7 overflow-x-auto border-b p-0">
                {TABS.map((t) => (
                  <TabsTrigger key={t.id} value={t.id} className="h-11 flex-none gap-2 rounded-none px-0 after:bottom-[-1px]! after:h-0.5! after:rounded-full after:bg-navy data-active:text-navy">
                    {TAB_ICON[t.id]}{t.name}
                    {role === "assistant" && ((t.id === "emails" && data.draft) || (t.id === "brief" && data.tasks.length)) ? <span className="size-1.5 rounded-full bg-person"><span className="sr-only">needs you</span></span> : null}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="brief" className="pt-6 text-base"><Brief file={file} role={role} selected={source} onSource={show} onEmails={() => changeTab("emails")} brokerLink={thread.findLast((m) => m.link)?.link ?? null} /></TabsContent>
              <TabsContent value="entry" className="pt-6 text-base"><Entry file={file} selected={source} onSource={show} /></TabsContent>
              <TabsContent value="emails" className="pt-6 text-base"><Emails file={file} role={role} thread={thread} /></TabsContent>
              <TabsContent value="record" className="pt-6 text-base"><Record id={file.id} events={events} /></TabsContent>
            </Tabs>
          )}
        </div>
      </div>
      {read ? <SourcePanel caseId={file.id} documents={data.documents} source={source} onSelect={setPicked} open={sheetOpen} onClose={() => setSheetOpen(false)} /> : null}
    </div>
  );
}

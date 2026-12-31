"use client";

import { ArrowLeft, Building2, CalendarDays, Mail, MapPin, Shield, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Follow } from "@/components/shell/follow";
import { RunTag } from "@/components/shell/run-tag";
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tile } from "@/components/ui/tile";
import { businessLook } from "@/lib/business-icon";
import { day } from "@/lib/format";
import { valueLabel } from "@/lib/reasons";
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
/** The next file waiting for the person who is looking. */
export type NextFile = { id: string; insured: string; business: string | null } | null;
export type ThreadItem = Omit<Message, "at"> & { at: string };
export type RecordItem = Omit<CaseEvent, "at"> & { at: string; /** The same moment in milliseconds. */ t: number };

type Props = { file: CaseFile; role: Role; next: NextFile; initialTab: Tab; thread: ThreadItem[]; events: RecordItem[]; stalled: boolean };

/** Where to look first: what a person has to check, then what holds the file, then the first fact. */
const firstSource = ({ data }: CaseFile): SourceRef | null => {
  const gap = data.assessment?.gaps.toSorted((a, b) => Number(b.result === "blocking") - Number(a.result === "blocking")).find((g) => data.sources[g.id]);
  return data.tasks.find((t) => t.source)?.source ?? (gap && data.sources[gap.id]) ?? data.facts.find((f) => f.source)?.source ?? null;
};

const Meta = ({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) => (
  <li className="flex items-center gap-1.5" title={label}><Icon className="size-4 shrink-0 text-[#a8a298]" strokeWidth={1.75} aria-hidden="true" /><span className="sr-only">{label}: </span>{children}</li>
);

export function CaseView({ file, role, next, initialTab, thread, events, stalled }: Props) {
  const { data, status } = file;
  const [tab, setTab] = useState<Tab>(initialTab);
  const [picked, setPicked] = useState<SourceRef | null>(null);
  // On small screens the source covers the page, so it only opens when asked for.
  const [sheetOpen, setSheetOpen] = useState(false);
  const source = picked ?? firstSource(file);
  const show = (ref: SourceRef) => { setPicked(ref); setSheetOpen(true); };
  const working = status === "working";
  const read = data.submission !== null;

  // A run plays to its last step before the brief takes over. `before` is how many
  // steps, and whether a brief, were already here when it began.
  const [playing, setPlaying] = useState(working);
  const [before, setBefore] = useState({ steps: working ? 0 : events.length, read: !working && read });
  if (working && !playing) setPlaying(true);
  if (!working && !playing && before.steps !== events.length) setBefore({ steps: events.length, read });
  const watching = playing || working || status === "failed";
  const beside = read && (!watching || before.read);

  const changeTab = (next: Tab) => {
    setTab(next);
    window.history.replaceState(null, "", next === "brief" ? `/cases/${file.id}` : `/cases/${file.id}?tab=${next}`);
  };
  const places = data.states.length > 3 ? `${data.states.length} states` : data.states.join(", ");

  return (
    <div className={beside ? "xl:grid xl:h-dvh xl:grid-cols-[minmax(0,1fr)_minmax(420px,40%)]" : ""}>
      <Follow id={file.id} on={(working && !stalled) || status === "waiting_broker"} />
      <div className="relative px-5 py-7 md:px-10 xl:overflow-y-auto">
        <div className="mx-auto max-w-[840px]">
          <div className="mb-5 flex items-center justify-between gap-4">
            <Link href="/work" className="flex items-center gap-1.5 text-sm text-soft transition-colors hover:text-ink"><ArrowLeft className="size-4" />My work</Link>
            <RunTag run={data.run} />
          </div>
          <div className="flex items-center gap-3.5"><Tile {...businessLook(data.business)} className="size-11" /><h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] text-balance">{data.insured}</h1></div>
          <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[15px]">
            {read ? <Meta icon={Shield} label="Insured value"><span className="font-medium tabular-nums">{valueLabel(data)}</span></Meta> : null}
            {read && data.startDate ? <Meta icon={CalendarDays} label="Cover starts">{day(data.startDate)}</Meta> : null}
            {read && data.locations ? <Meta icon={MapPin} label="Locations">{data.locations} {data.locations === 1 ? "location" : "locations"}{places ? `, ${places}` : ""}</Meta> : null}
            {data.business ? <Meta icon={Building2} label="Business">{data.business}</Meta> : null}
            <Meta icon={Mail} label="Broker">{data.broker.firm}</Meta>
          </ul>
          <Progress file={playing ? { ...file, status: status === "failed" ? "failed" : "working" } : file} />
          {watching ? <Working id={file.id} events={events.slice(before.steps)} attachments={before.read ? [] : thread.find((m) => m.attachments.length)?.attachments ?? []} done={!working && status !== "failed"} failed={status === "failed"} stalled={stalled} onPlayed={() => { setPlaying(false); window.scrollTo({ top: 0 }); }} /> : (
            <Tabs value={tab} onValueChange={(next) => changeTab(next as Tab)} className="rise gap-0">
              <TabsList variant="line" className="h-10! w-full justify-start relative gap-5 border-b p-0">
                {TABS.map((t) => (
                  <TabsTrigger key={t.id} value={t.id} className="h-10 flex-none rounded-none px-0 font-normal after:hidden data-active:font-medium">
                    {t.name}
                    {role === "assistant" && ((t.id === "emails" && data.draft) || (t.id === "brief" && data.tasks.length)) ? <span className="size-1.5 rounded-full bg-person"><span className="sr-only">needs you</span></span> : null}
                  </TabsTrigger>
                ))}
                <TabsIndicator className="absolute bottom-[-1px] left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) bg-brand transition-[translate,width] duration-300 ease-(--ease-iris)" renderBeforeHydration />
              </TabsList>
              <TabsContent value="brief" className="pt-8 text-base"><Brief file={file} role={role} next={next} selected={source} onSource={show} onEmails={() => changeTab("emails")} brokerLink={thread.findLast((m) => m.link)?.link ?? null} /></TabsContent>
              <TabsContent value="entry" className="rise pt-8 text-base"><Entry file={file} selected={source} onSource={show} /></TabsContent>
              <TabsContent value="emails" className="rise pt-8 text-base"><Emails file={file} role={role} thread={thread} /></TabsContent>
              <TabsContent value="record" className="rise pt-8 text-base"><Record id={file.id} events={events} /></TabsContent>
            </Tabs>
          )}
        </div>
      </div>
      {beside ? <SourcePanel caseId={file.id} documents={data.documents} source={source} onSelect={setPicked} open={sheetOpen} onClose={() => setSheetOpen(false)} /> : null}
    </div>
  );
}

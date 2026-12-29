"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SampleTag } from "@/components/shell/sample-tag";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { day, money } from "@/lib/format";
import { TABS, type Tab } from "@/lib/tabs";
import type { Case, CaseEvent, Message, Role, SourceRef } from "@/lib/types";
import { Brief } from "./brief";
import { Emails } from "./emails";
import { Entry } from "./entry";
import { Progress } from "./progress";
import { Record } from "./record";
import { SourcePanel } from "./source-panel";

export type CaseFile = Omit<Case, "receivedAt">;
export type ThreadItem = Omit<Message, "at"> & { at: string };
export type RecordItem = Omit<CaseEvent, "at"> & { at: string };

type Props = { file: CaseFile; role: Role; initialTab: Tab; thread: ThreadItem[]; events: RecordItem[] };

export function CaseView({ file, role, initialTab, thread, events }: Props) {
  const { data } = file;
  const [tab, setTab] = useState<Tab>(initialTab);
  const [source, setSource] = useState<SourceRef>(() => data.entry.find((f) => f.status === "missing")?.source ?? data.facts[0].source);
  // On small screens the source covers the page, so it only opens when asked for.
  const [sheetOpen, setSheetOpen] = useState(false);
  const show = (ref: SourceRef) => { setSource(ref); setSheetOpen(true); };

  const changeTab = (next: Tab) => {
    setTab(next);
    window.history.replaceState(null, "", next === "brief" ? `/cases/${file.id}` : `/cases/${file.id}?tab=${next}`);
  };

  return (
    <div className="xl:grid xl:h-dvh xl:grid-cols-[minmax(0,1fr)_minmax(420px,40%)]">
      <div className="px-5 py-7 md:px-10 xl:overflow-y-auto">
        <div className="mx-auto max-w-[760px]">
          <div className="mb-5 flex items-center justify-between gap-4">
            <Link href="/work" className="flex items-center gap-1.5 text-sm text-soft transition-colors hover:text-ink"><ArrowLeft className="size-4" />My work</Link>
            {data.sample ? <SampleTag /> : null}
          </div>
          <h1 className="text-[34px] leading-[1.08] tracking-[-0.035em] text-balance">{data.insured}</h1>
          <p className="mt-2 text-soft">
            {data.business}, {data.locations} locations in {data.states}. <span className="text-ink">{money(data.tiv)}</span> insured, starting <span className="text-ink">{day(data.startDate)}</span>. Sent by {data.broker.firm}.
          </p>
          <Progress file={file} />
          <Tabs value={tab} onValueChange={(next) => changeTab(next as Tab)} className="gap-0">
            <TabsList variant="line" className="h-10! w-full justify-start gap-5 border-b p-0">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="h-10 flex-none rounded-none px-0 font-normal after:bottom-[-1px]! after:h-px! after:bg-navy">
                  {t.name}
                  {t.id === "emails" && data.draft && role === "assistant" ? <span className="size-1.5 rounded-full bg-person"><span className="sr-only">needs you</span></span> : null}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="brief" className="pt-8 text-base"><Brief file={file} role={role} selected={source} onSource={show} onEmails={() => changeTab("emails")} /></TabsContent>
            <TabsContent value="entry" className="pt-8 text-base"><Entry file={file} selected={source} onSource={show} /></TabsContent>
            <TabsContent value="emails" className="pt-8 text-base"><Emails file={file} role={role} thread={thread} /></TabsContent>
            <TabsContent value="record" className="pt-8 text-base"><Record events={events} /></TabsContent>
          </Tabs>
        </div>
      </div>
      <SourcePanel documents={data.documents} source={source} onSelect={setSource} open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </div>
  );
}

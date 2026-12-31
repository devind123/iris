import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseView } from "@/components/case/case-view";
import { time } from "@/lib/format";
import { TABS, type Tab } from "@/lib/tabs";
import { needsRole } from "@/lib/work";
import { session } from "@/server/session";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; doc?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ store, workspace }, { id }] = await Promise.all([session(), params]);
  return { title: (await store.getCase(workspace, id))?.data.insured ?? "Case not found" };
}

export default async function CasePage({ params, searchParams }: Props) {
  const [{ store, workspace, role }, { id }, { tab, doc }] = await Promise.all([session(), params, searchParams]);
  const [file, cases, thread, events, turns] = await Promise.all([store.getCase(workspace, id), store.listCases(workspace), store.listThread(workspace, id), store.listEvents(workspace, id), store.listQuestions(workspace, id)]);
  if (!file) notFound();
  const next = cases.find((c) => c.id !== file.id && needsRole(c, role));
  return (
    <CaseView
      key={file.id}
      file={{ id: file.id, status: file.status, route: file.route, data: file.data, decision: file.decision }}
      role={role}
      next={next ? { id: next.id, insured: next.data.insured, business: next.data.business } : null}
      stalled={file.status === "working" && !(await store.isRunning(workspace, file.id))}
      initialTab={TABS.some((t) => t.id === tab) ? (tab as Tab) : "brief"}
      turns={turns}
      initialDoc={doc ?? null}
      thread={thread.map((m) => ({ ...m, at: `${time(m.at)} ET` }))}
      events={events.map((e) => ({ ...e, at: `${time(e.at)} ET`, t: e.at.getTime() }))}
    />
  );
}

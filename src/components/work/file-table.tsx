import { CalendarDays, Clock, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { elapsed, money } from "@/lib/format";
import { HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import type { Case, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { rowFor } from "@/lib/work";

const COLUMNS = "xl:grid-cols-[minmax(180px,1.5fr)_minmax(84px,.6fr)_minmax(130px,.8fr)_minmax(200px,1.4fr)_minmax(80px,.5fr)_112px]";
const shortDay = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(iso));
const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
/** One unit is enough to compare rows. The exact time is in the case. */
const waited = (from: Date) => elapsed(from).replace(/( h) \d+ min$/, "$1");

/** Every kind of information has its own column and its own look. */
export function FileTable({ files, role, mine = false }: { files: Case[]; role: Role; mine?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-lift">
      <div className={cn("hidden gap-x-5 border-b px-5 py-2.5 text-[13px] text-soft xl:grid", COLUMNS)} aria-hidden="true">
        <span>Submission</span><span>Value</span><span>Cover starts</span><span>Iris recommends</span><span>Waiting</span><span className="text-right">{mine ? "" : "With"}</span>
      </div>
      <ul>{files.map((file) => <Row key={file.id} file={file} role={role} mine={mine} />)}</ul>
    </div>
  );
}

function Row({ file, role, mine }: { file: Case; role: Role; mine: boolean }) {
  const { data } = file;
  const row = rowFor(file, role);
  const Icon = row.outcome === "hold" ? HOLD_ICON : row.outcome === "reading" ? LoaderCircle : OUTCOME_ICON[row.outcome];
  const tab = role === "compliance" ? "?tab=record" : mine && role === "assistant" && data.draft && !data.tasks.length ? "?tab=emails" : "";
  return (
    <li className="border-b last:border-b-0">
      <Link href={`/cases/${file.id}${tab}`} className={cn("group grid grid-cols-2 items-center gap-x-5 gap-y-3 px-5 py-3.5 transition-colors hover:bg-paper focus-visible:bg-paper focus-visible:outline-none", COLUMNS)}>
        <span className="col-span-2 min-w-0 xl:col-span-1">
          <span className="block truncate text-[16px] font-medium tracking-[-0.015em]">{data.insured}</span>
          <span className="block truncate text-[13px] text-soft">{data.business ?? "Not read yet"}</span>
        </span>
        <span className="text-[16px] font-medium tracking-[-0.01em] tabular-nums">{data.assessment ? money(data.tiv) : <span className="text-sm font-normal text-soft">Reading</span>}</span>
        <span className="flex items-center gap-2 text-sm whitespace-nowrap">
          <CalendarDays className="size-4 shrink-0 text-[#a8a298]" strokeWidth={1.75} aria-hidden="true" />
          {data.startDate ? <span>{shortDay(data.startDate)}<span className="ml-1.5 text-[13px] text-soft">{daysTo(data.startDate)} days</span></span> : <span className="text-soft">Not known</span>}
        </span>
        <span className="col-span-2 flex min-w-0 items-center gap-2.5 xl:col-span-1"><Tag tone={row.tone} icon={Icon}>{row.label}</Tag><span className="truncate text-[13px] text-soft">{row.note}</span></span>
        <span className="flex items-center gap-1.5 text-sm whitespace-nowrap text-soft tabular-nums" title={`${elapsed(file.receivedAt)} since it arrived`}><Clock className="size-4 text-[#a8a298]" strokeWidth={1.75} aria-hidden="true" />{waited(file.receivedAt)}</span>
        {mine
          ? <span className={cn(buttonVariants({ variant: "outline" }), "h-8 justify-self-end px-3.5 group-hover:border-ink group-hover:bg-ink group-hover:text-white")}>{row.action}</span>
          : <span className="truncate text-right text-sm text-soft">{row.holder}</span>}
      </Link>
    </li>
  );
}

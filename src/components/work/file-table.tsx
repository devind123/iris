import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { createElement } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { businessIcon } from "@/lib/business-icon";
import { elapsed, money, time } from "@/lib/format";
import { HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import type { Case, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { rowFor } from "@/lib/work";

/* One grid for the heading and every row, so columns line up down the page and
   across both lists. Each cell has two lines: the thing itself, then its detail. */
const COLUMNS = "xl:grid-cols-[minmax(204px,2fr)_minmax(92px,.8fr)_minmax(92px,.8fr)_minmax(168px,1.3fr)_minmax(108px,.9fr)_124px]";
const shortDay = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(iso));
const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
/** One unit is enough to compare rows. The exact time is in the case. */
const waited = (from: Date) => elapsed(from).replace(/( h) \d+ min$/, "$1");

export function FileTable({ files, role, mine = false }: { files: Case[]; role: Role; mine?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-lift">
      <div className={cn("hidden h-10 items-center gap-x-6 border-b bg-[#f7f8fa] px-5 text-[13px] text-soft xl:grid", COLUMNS)} aria-hidden="true">
        <span>Submission</span><span>Value</span><span>Cover starts</span><span>Iris recommends</span><span>Waiting</span><span>{mine ? "" : "Who has it"}</span>
      </div>
      <ul>{files.map((file) => <Row key={file.id} file={file} role={role} mine={mine} />)}</ul>
    </div>
  );
}

/** The two lines every cell shares. */
function Cell({ top, under, className }: { top: React.ReactNode; under: React.ReactNode; className?: string }) {
  return (
    <span className={cn("block min-w-0", className)}>
      <span className="flex h-[22px] items-center text-[15px] leading-[22px] font-medium tabular-nums">{top}</span>
      <span className="mt-0.5 block truncate text-[13px] leading-5 text-soft tabular-nums">{under}</span>
    </span>
  );
}

function Row({ file, role, mine }: { file: Case; role: Role; mine: boolean }) {
  const { data } = file;
  const row = rowFor(file, role);
  const tab = role === "compliance" ? "?tab=record" : mine && role === "assistant" && data.draft && !data.tasks.length ? "?tab=emails" : "";
  return (
    <li className="border-b last:border-b-0">
      <Link href={`/cases/${file.id}${tab}`} className={cn("group grid grid-cols-2 items-center gap-x-6 gap-y-3.5 px-5 py-4 transition-colors hover:bg-[#f7f9fc] focus-visible:bg-[#f7f9fc] focus-visible:outline-none", COLUMNS)}>
        <span className="col-span-2 flex min-w-0 items-center gap-3.5 xl:col-span-1">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#e8f0f9] text-navy" aria-hidden="true">{createElement(businessIcon(data.business), { className: "size-[18px]", strokeWidth: 1.75 })}</span>
          <Cell top={<span className="truncate">{data.insured}</span>} under={data.business ?? "Not read yet"} />
        </span>
        <Cell top={data.assessment ? money(data.tiv) : "Reading"} under={data.assessment ? `${data.locations} ${data.locations === 1 ? "location" : "locations"}` : ""} />
        <Cell top={data.startDate ? shortDay(data.startDate) : "Not known"} under={data.startDate ? `in ${daysTo(data.startDate)} days` : ""} />
        <Cell top={<Tag tone={row.tone} icon={row.outcome === "hold" ? HOLD_ICON : row.outcome === "reading" ? LoaderCircle : OUTCOME_ICON[row.outcome]}>{row.label}</Tag>} under={row.note} />
        <Cell top={waited(file.receivedAt)} under={`since ${time(file.receivedAt).split(", ").at(-1)}`} />
        {mine
          ? <span className={cn(buttonVariants(), "col-span-2 h-10 bg-navy px-4 group-hover:bg-[#0a4f94] xl:col-span-1 xl:h-9 xl:w-[92px] xl:justify-self-end")}>{row.action}</span>
          : <Cell top={<span className="truncate">{row.holder}</span>} under={row.title} />}
      </Link>
    </li>
  );
}

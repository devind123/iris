import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Tile } from "@/components/ui/tile";
import { businessLook } from "@/lib/business-icon";
import { limitsBehind } from "@/lib/limits";
import type { Case, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { valueLabel } from "@/lib/reasons";
import { hoursOpen, rowFor } from "@/lib/work";
import { workingTime } from "@/lib/working-time";
import { Why } from "./why";

/* One grid for the heading and every row, so columns line up down the page and
   across both lists. Every cell is two short lines, so every row is one height. */
const COLUMNS = "xl:gap-x-3 min-[90rem]:gap-x-6 min-[90rem]:px-6 xl:grid-cols-[minmax(212px,1.5fr)_minmax(114px,.7fr)_minmax(76px,.6fr)_minmax(208px,1.6fr)_minmax(118px,.8fr)_minmax(120px,.7fr)]";
/* The line stops where the text does, while the hover colour runs a little wider. */
const LINE = "before:absolute before:inset-x-4 before:bottom-0 before:h-px before:bg-line min-[90rem]:before:inset-x-6";
const shortDay = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(iso));
const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
const weekday = (at: Date) => new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }).format(at);

export function FileTable({ files, role, mine = false }: { files: Case[]; role: Role; mine?: boolean }) {
  return (
    <div className="-mx-4 min-[90rem]:-mx-6">
      <div className={cn("hidden relative h-10 items-center gap-x-4 px-4 text-[13px] text-soft xl:grid", LINE, COLUMNS)} aria-hidden="true">
        <span>Submission</span><span>Value</span><span>Cover starts</span><span>Iris Recommendation</span><span title="Monday to Friday, 9 to 5 Eastern">Working hours</span><span>{mine ? "" : "Who has it"}</span>
      </div>
      <ul className="stagger">{files.map((file) => <Row key={file.id} file={file} role={role} mine={mine} />)}</ul>
    </div>
  );
}

/** The two lines every cell shares. */
function Cell({ top, under, className }: { top: React.ReactNode; under: React.ReactNode; className?: string }) {
  return (
    <span className={cn("block min-w-0", className)}>
      <span className="flex min-h-[22px] items-center text-[15px] leading-[22px] font-medium tabular-nums">{top}</span>
      <span className="mt-1 block text-[13px] leading-5 text-soft tabular-nums">{under}</span>
    </span>
  );
}

function Row({ file, role, mine }: { file: Case; role: Role; mine: boolean }) {
  const { data } = file;
  const row = rowFor(file, role);
  const tab = role === "compliance" ? "?tab=record" : mine && role === "assistant" && data.draft && !data.tasks.length ? "?tab=emails" : "";
  const href = `/cases/${file.id}${tab}`;
  return (
    <li className={cn("group relative grid grid-cols-2 items-center gap-x-4 gap-y-4 rounded-xl px-4 py-5 transition-colors last:before:hidden hover:bg-paper has-focus-visible:bg-paper", LINE, COLUMNS)}>
        <span className="col-span-2 flex min-w-0 items-center gap-3 min-[90rem]:gap-4 xl:col-span-1">
          <Tile {...businessLook(data.business)} />
          <Cell top={<Link href={href} className="truncate outline-none after:absolute after:inset-0 focus-visible:underline focus-visible:decoration-brand focus-visible:decoration-2 focus-visible:underline-offset-4">{data.insured}</Link>} under={<span className="block truncate" title={data.business ?? undefined}>{data.business ?? "Not read yet"}</span>} />
        </span>
        <Cell top={<span className="xl:whitespace-nowrap">{data.assessment ? valueLabel(data) : "Reading"}</span>} under={data.assessment ? `${data.locations} ${data.locations === 1 ? "location" : "locations"}` : ""} />
        <Cell top={data.startDate ? shortDay(data.startDate) : "Not known"} under={data.startDate ? `in ${daysTo(data.startDate)} days` : ""} />
        <Why outcome={row.outcome} label={row.label} tone={row.tone} short={row.short} reason={row.reason} limits={limitsBehind(data.assessment?.checks ?? [])} />
        <Cell top={workingTime(hoursOpen(file))} under={file.decision ? "to decision" : `since ${weekday(file.receivedAt)}`} />
        {mine
          ? <span className={cn(buttonVariants({ variant: "outline" }), "col-span-2 h-10 px-4 group-hover:border-ink group-hover:bg-ink group-hover:text-white xl:col-span-1 xl:h-9 xl:w-[92px] xl:justify-self-end")}>{row.action}</span>
          : <Cell top={<span className="truncate">{row.holder}</span>} under={row.title} />}
    </li>
  );
}

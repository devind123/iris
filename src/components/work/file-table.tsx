import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { Tile } from "@/components/ui/tile";
import { businessLook } from "@/lib/business-icon";
import { HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import type { Case, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { valueLabel } from "@/lib/reasons";
import { hoursOpen, rowFor } from "@/lib/work";
import { workingTime } from "@/lib/working-time";

/* One grid for the heading and every row, so columns line up down the page and
   across both lists. The reason wraps, because it is the point of the row. */
const COLUMNS = "xl:grid-cols-[minmax(212px,1.4fr)_minmax(84px,.7fr)_minmax(76px,.6fr)_minmax(240px,2.6fr)_minmax(118px,.9fr)_96px]";
const shortDay = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(iso));
const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
const weekday = (at: Date) => new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }).format(at);

export function FileTable({ files, role, mine = false }: { files: Case[]; role: Role; mine?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-lift">
      <div className={cn("hidden h-10 items-center gap-x-4 border-b bg-paper px-5 text-[13px] text-soft xl:grid", COLUMNS)} aria-hidden="true">
        <span>Submission</span><span>Value</span><span>Cover starts</span><span>Status</span><span title="Monday to Friday, 9 to 5 Eastern">Working hours</span><span>{mine ? "" : "Who has it"}</span>
      </div>
      <ul>{files.map((file) => <Row key={file.id} file={file} role={role} mine={mine} />)}</ul>
    </div>
  );
}

/** The two lines every cell shares. */
function Cell({ top, under, className }: { top: React.ReactNode; under: React.ReactNode; className?: string }) {
  return (
    <span className={cn("block min-w-0", className)}>
      <span className="flex min-h-[22px] items-center text-[15px] leading-[22px] font-medium tabular-nums">{top}</span>
      <span className="mt-0.5 block text-[13px] leading-5 text-soft tabular-nums">{under}</span>
    </span>
  );
}

function Row({ file, role, mine }: { file: Case; role: Role; mine: boolean }) {
  const { data } = file;
  const row = rowFor(file, role);
  const tab = role === "compliance" ? "?tab=record" : mine && role === "assistant" && data.draft && !data.tasks.length ? "?tab=emails" : "";
  return (
    <li className="border-b last:border-b-0">
      <Link href={`/cases/${file.id}${tab}`} className={cn("group grid grid-cols-2 items-start gap-x-4 gap-y-3.5 px-5 py-4 transition-colors hover:bg-paper focus-visible:bg-paper focus-visible:outline-none", COLUMNS)}>
        <span className="col-span-2 flex min-w-0 items-center gap-3 xl:col-span-1">
          <Tile {...businessLook(data.business)} />
          <Cell top={<span className="truncate">{data.insured}</span>} under={data.business ?? "Not read yet"} />
        </span>
        <Cell top={data.assessment ? valueLabel(data) : "Reading"} under={data.assessment ? `${data.locations} ${data.locations === 1 ? "location" : "locations"}` : ""} />
        <Cell top={data.startDate ? shortDay(data.startDate) : "Not known"} under={data.startDate ? `in ${daysTo(data.startDate)} days` : ""} />
        <span className="col-span-2 block min-w-0 xl:col-span-1">
          <Tag tone={row.tone} icon={row.outcome === "hold" ? HOLD_ICON : row.outcome === "reading" ? LoaderCircle : OUTCOME_ICON[row.outcome]}>{row.label}</Tag>
          <span className="mt-1 block text-[13px] leading-[19px] text-pretty text-soft tabular-nums">{row.reason}</span>
        </span>
        <Cell top={workingTime(hoursOpen(file))} under={file.decision ? "to decision" : `since ${weekday(file.receivedAt)}`} />
        {mine
          ? <span className={cn(buttonVariants(), "col-span-2 h-10 px-4 group-hover:bg-primary/85 xl:col-span-1 xl:h-9 xl:w-[92px] xl:self-center xl:justify-self-end")}>{row.action}</span>
          : <Cell top={<span className="truncate">{row.holder}</span>} under={row.title} />}
      </Link>
    </li>
  );
}

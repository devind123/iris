import { ArrowRight, CalendarDays, Check, CircleAlert, Clock, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";
import { Tag } from "@/components/ui/tag";
import { LIMITS } from "@/lib/authority";
import { elapsed, money } from "@/lib/format";
import { businessIcon, HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import type { Case, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { rowFor } from "@/lib/work";

const COLUMNS = "xl:grid-cols-[minmax(190px,1.6fr)_minmax(118px,.8fr)_minmax(104px,.7fr)_minmax(196px,1.25fr)_76px_118px]";
const shortDay = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(iso));
const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
/** One unit is enough to compare rows. The exact time is in the case. */
const waited = (from: Date) => elapsed(from).replace(/ \d+ min$/, (m) => (elapsed(from).includes(" h") ? "" : m));

/** Every kind of information has its own column and its own look. */
export function FileTable({ files, role, mine = false }: { files: Case[]; role: Role; mine?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-lift">
      <div className={cn("hidden items-center gap-x-5 border-b bg-muted/60 px-5 py-2.5 text-[13px] text-soft xl:grid", COLUMNS)} aria-hidden="true">
        <span>Submission</span><span>Insured value</span><span>Cover starts</span><span>Iris recommends</span><span>Waiting</span><span className="text-right">{mine ? "" : "Who has it"}</span>
      </div>
      <ul>{files.map((file) => <Row key={file.id} file={file} role={role} mine={mine} />)}</ul>
    </div>
  );
}

function Row({ file, role, mine }: { file: Case; role: Role; mine: boolean }) {
  const { data } = file;
  const row = rowFor(file, role);
  const limit = LIMITS[file.route];
  const share = data.tiv && Number.isFinite(limit) ? Math.min(100, (data.tiv / limit) * 100) : 100;
  const Icon = row.outcome === "hold" ? HOLD_ICON : row.outcome === "reading" ? LoaderCircle : OUTCOME_ICON[row.outcome];
  const tab = role === "compliance" ? "?tab=record" : mine && role === "assistant" && data.draft && !data.tasks.length ? "?tab=emails" : "";
  return (
    <li className="border-b last:border-b-0">
      <Link href={`/cases/${file.id}${tab}`} className={cn("group grid grid-cols-2 items-center gap-x-5 gap-y-4 px-5 py-4 transition-colors hover:bg-sky/35 focus-visible:bg-sky/35 focus-visible:outline-none", COLUMNS)}>
        <span className="col-span-2 flex min-w-0 items-center gap-3.5 xl:col-span-1">
          <IconTile icon={businessIcon(data.business)} />
          <span className="min-w-0">
            <span className="block truncate text-[16px] font-medium tracking-[-0.015em]">{data.insured}</span>
            <span className="block truncate text-[13px] text-soft">{data.business ?? "Not read yet"}</span>
          </span>
        </span>

        <span>
          {data.assessment ? (
            <>
              <span className="block text-[18px] font-semibold tracking-[-0.02em] tabular-nums">{money(data.tiv)}</span>
              <span className="mt-1.5 flex items-center gap-2" title={Number.isFinite(limit) ? `${money(data.tiv)} of the ${money(limit)} this person can decide` : "Above $50M, so the CUO decides"}>
                <span className="h-1 w-14 overflow-hidden rounded-full bg-[#e6e9ee]"><span className="block h-full rounded-full bg-navy" style={{ width: `${share}%` }} /></span>
                <span className="text-xs text-soft">{Number.isFinite(limit) ? `of ${money(limit)}` : "CUO"}</span>
              </span>
            </>
          ) : <span className="text-soft">Reading</span>}
        </span>

        <span className="flex items-start gap-2">
          {data.startDate ? <><CalendarDays className="mt-0.5 size-4 shrink-0 text-refer" strokeWidth={1.75} aria-hidden="true" /><span><span className="block text-sm font-medium">{shortDay(data.startDate)}</span><span className="block text-xs text-soft">in {daysTo(data.startDate)} days</span></span></> : <span className="text-sm text-soft">Not known</span>}
        </span>

        <span className="col-span-2 xl:col-span-1">
          <Tag tone={row.tone} icon={Icon}>{row.label}</Tag>
          <span className="mt-1.5 flex items-center gap-1.5 text-[13px] text-soft">
            {row.settled ? <Check className="size-3.5 shrink-0 text-quote" strokeWidth={2.25} aria-hidden="true" /> : <CircleAlert className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />}
            <span className="truncate">{row.note}</span>
          </span>
        </span>

        <span className="flex items-center gap-1.5 text-sm tabular-nums" title={`${elapsed(file.receivedAt)} since it arrived`}><Clock className="size-4 text-soft" strokeWidth={1.75} aria-hidden="true" />{waited(file.receivedAt)}</span>

        {mine ? (
          <span className={cn(buttonVariants(), "h-9 justify-self-end bg-navy px-3.5 group-hover:bg-[#0a4f94]")}>{row.action}<ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" /></span>
        ) : (
          <span className="flex items-center justify-end gap-2 text-sm"><span className="truncate text-soft">{row.holder}</span><ArrowRight className="size-4 shrink-0 text-soft transition-transform duration-200 group-hover:translate-x-0.5" /></span>
        )}
      </Link>
    </li>
  );
}

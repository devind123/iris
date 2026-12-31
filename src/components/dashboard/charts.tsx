import type { LucideIcon } from "lucide-react";
import { Tile, type Hue } from "@/components/ui/tile";
import { About, Mark } from "@/components/ui/tip";
import { cn } from "@/lib/utils";

export function Card({ title, about, children, className }: { title: string; about?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-xl bg-white p-6 shadow-lift", className)}>
      <h3 className="mb-5 flex items-center gap-1.5 text-[15px] leading-5 font-semibold tracking-[-0.01em]">{title}{about ? <About about={title.toLowerCase()}>{about}</About> : null}</h3>
      {children}
    </section>
  );
}

export type Figure = { icon: LucideIcon; hue: Hue; name: string; value: string; note: string; about?: string };

/** The headline numbers, four across. */
export function Figures({ items }: { items: Figure[] }) {
  return (
    <dl className="grid gap-px overflow-hidden rounded-xl bg-line shadow-lift sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ icon, hue, name, value, note, about }) => (
        <div key={name} className="flex min-w-0 flex-col bg-white p-6">
          <dt className="flex items-center gap-2.5 text-sm text-soft"><Tile icon={icon} hue={hue} className="size-7 rounded-md [&>svg]:size-[15px]" />{name}{about ? <About about={name.toLowerCase()}>{about}</About> : null}</dt>
          <dd className="mt-4 text-[28px] leading-8 font-semibold tracking-[-0.03em]">{value}</dd>
          <dd className="mt-1 truncate text-[13px] leading-5 text-soft">{note}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One bar for each group, with its count at the end. Groups with nothing in them are left out. */
export function Bars({ rows, unit }: { rows: { name: string; count: number; color: string; icon?: LucideIcon }[]; unit: string }) {
  const shown = rows.filter((r) => r.count);
  const most = Math.max(1, ...shown.map((r) => r.count));
  if (!shown.length) return <p className="text-sm text-soft">Nothing is open.</p>;
  return (
    <ul className="space-y-3.5">
      {shown.map(({ name, count, color, icon: Icon }) => (
        <li key={name} className="grid grid-cols-[148px_minmax(0,1fr)] items-center gap-3 text-sm">
          <span className="flex min-w-0 items-center gap-2">{Icon ? <Icon className="size-4 shrink-0" style={{ color }} strokeWidth={2.25} aria-hidden="true" /> : null}<span className="truncate">{name}</span></span>
          <span className="flex items-center gap-2.5">
            <Mark says={`${name}: ${count} ${count === 1 ? unit : `${unit}s`}`} className="grow-x h-5 rounded-r-[4px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand" style={{ width: `${(count / most) * 88}%`, background: color }} />
            <span className="font-medium tabular-nums">{count}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const Key = ({ color }: { color: string }) => <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden="true" />;

/** One stacked bar for each kind of file on a shared scale, and the numbers in a table underneath. */
export function Split({ groups, parts, say }: { groups: string[]; parts: { name: string; color: string; values: number[] }[]; say: (value: number) => string }) {
  const totals = groups.map((_, g) => parts.reduce((sum, p) => sum + p.values[g], 0));
  const most = Math.max(...totals);
  return (
    <>
      <div className="space-y-4">
        {groups.map((group, g) => (
          <div key={group}>
            <p className="mb-1.5 flex justify-between gap-3 text-sm"><span>{group}</span><span className="font-medium tabular-nums">{say(totals[g])}</span></p>
            <div className="grow-x flex h-5 gap-0.5" style={{ width: `${(totals[g] / most) * 100}%` }}>
              {parts.map((p) => (p.values[g] ? <Mark key={p.name} says={`${p.name}: ${say(p.values[g])}`} className="h-full min-w-[3px] rounded-[3px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand" style={{ flex: `${p.values[g]} 1 0`, background: p.color }} /> : null))}
            </div>
          </div>
        ))}
      </div>
      <table className="mt-6 w-full text-left text-[13px] leading-5 tabular-nums">
        <thead className="text-soft"><tr><th className="pb-2 font-normal">Waiting on</th>{groups.map((g) => <th key={g} className="pb-2 pl-3 text-right font-normal">{g}</th>)}</tr></thead>
        <tbody>
          {parts.map((p) => (
            <tr key={p.name}><td className="py-1.5"><span className="flex items-center gap-2"><Key color={p.color} />{p.name}</span></td>{p.values.map((v, i) => <td key={groups[i]} className={cn("py-1.5 pl-3 text-right", !v && "text-soft")}>{v ? say(v) : "None"}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Stacked columns with the total on top. */
export function Columns({ columns, series }: { columns: { name: string; counts: number[] }[]; series: { name: string; color: string }[] }) {
  const total = (counts: number[]) => counts.reduce((a, b) => a + b, 0);
  const most = Math.max(...columns.map((c) => total(c.counts)));
  return (
    <div className="flex flex-1 flex-col">
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">{series.map((s) => <li key={s.name} className="flex items-center gap-2"><Key color={s.color} />{s.name}</li>)}</ul>
      <div className="grid min-h-[210px] flex-1 auto-cols-fr grid-flow-col border-b border-input">
        {columns.map((c) => (
          <div key={c.name} className="flex flex-col items-center justify-end">
            <span className="mb-1.5 text-sm font-medium tabular-nums">{total(c.counts)}</span>
            <div className="grow-y flex w-10 max-w-[70%] flex-col-reverse gap-0.5" style={{ height: `${(total(c.counts) / most) * 86}%` }}>
              {c.counts.map((n, i) => (n ? <Mark key={series[i].name} says={`${c.name}: ${n} ${series[i].name.toLowerCase()}`} className="min-h-[3px] w-full outline-offset-2 last:rounded-t-[4px] focus-visible:outline-2 focus-visible:outline-brand" style={{ flex: `${n} 1 0`, background: series[i].color }} /> : null))}
            </div>
          </div>
        ))}
      </div>
      <div className="grid auto-cols-fr grid-flow-col pt-2 text-center text-[13px] text-soft">{columns.map((c) => <span key={c.name}>{c.name}</span>)}</div>
    </div>
  );
}

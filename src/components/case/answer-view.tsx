import { Check, FlaskConical, Pause, UserRound, X } from "lucide-react";
import { Tag } from "@/components/ui/tag";
import type { View, WhatIf } from "@/lib/types";
import { cn } from "@/lib/utils";

const numeric = (cell: string) => /^[$\d(-]/.test(cell) && !/^\d{4}-|[a-z]{3}/i.test(cell);

const OUTCOME = { quote: { name: "Quote", tone: "quote", icon: Check }, refer: { name: "Refer", tone: "refer", icon: UserRound }, decline: { name: "Decline", tone: "decline", icon: X }, hold: { name: "On hold", tone: "person", icon: Pause } } as const;

/** A table or chart inside an answer. Every value is written out, so nothing depends on colour or hovering. */
export function AnswerView({ view }: { view: View }) {
  const say = (n: number) => (view.kind !== "table" && view.money ? `$${n.toLocaleString("en-US")}` : n.toLocaleString("en-US"));
  const most = view.kind === "table" ? 0 : Math.max(...view.items.map((i) => i.value));
  return (
    <figure className="rise mt-3 overflow-hidden rounded-xl bg-white shadow-lift">
      <figcaption className="px-4 pt-3 pb-2 text-[13px] font-medium">{view.title}</figcaption>
      {view.kind === "table" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] leading-5 tabular-nums">
            <thead className="border-y bg-paper text-soft"><tr>{view.columns.map((c, i) => <th key={i} className={cn("px-3 py-2 font-normal whitespace-nowrap first:pl-4 last:pr-4", view.rows.every((r) => numeric(r[i])) && "text-right")}>{c}</th>)}</tr></thead>
            <tbody>{view.rows.map((r, n) => <tr key={n} className="border-b border-[#f1efec] last:border-0">{r.map((cell, i) => <td key={i} className={cn("px-3 py-2 align-top first:pl-4 last:pr-4", view.rows.every((x) => numeric(x[i])) && "text-right whitespace-nowrap")}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : view.kind === "bars" ? (
        <ul className="space-y-3 px-4 pt-1 pb-4 text-[13px] leading-5">
          {view.items.map((i) => (
            <li key={i.label}>
              <p className="flex justify-between gap-3"><span className="min-w-0">{i.label}</span><span className="shrink-0 font-medium tabular-nums">{say(i.value)}</span></p>
              <span className="grow-x mt-1 block h-2 min-w-[3px] rounded-r-[4px] bg-brand" style={{ width: `${(i.value / most) * 100}%` }} aria-hidden="true" />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex items-stretch px-4 pt-2 pb-3 text-center text-xs leading-4">
          {view.items.map((i) => (
            <li key={i.label} className="flex min-w-0 flex-1 flex-col">
              <span className="flex h-36 flex-col items-center justify-end border-b">
                <span className="mb-1 font-medium tabular-nums">{view.money && view.items.length > 4 ? `$${Math.round(i.value / 1000)}k` : say(i.value)}</span>
                <span className="grow-y w-9 max-w-[70%] rounded-t-[4px] bg-brand" style={{ height: `${(i.value / most) * 80}%`, minHeight: i.value ? 3 : 0 }} aria-hidden="true" />
              </span>
              <span className="px-1 pt-1.5 break-words text-soft">{i.label}</span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** The what-if cases Iris ran. The outcomes come from the rules, not from the model. */
export function Tests({ tests }: { tests: WhatIf[] }) {
  return (
    <div className="rise mt-3 rounded-xl bg-white shadow-lift">
      <p className="flex items-center gap-2 px-4 pt-3 pb-1 text-[13px] font-medium"><FlaskConical className="size-3.5 text-brand" aria-hidden="true" />Tested on a copy, using the real rules</p>
      <ul className="px-4 pb-2 text-[13px] leading-5">
        {tests.map((t, i) => (
          <li key={i} className="flex items-center justify-between gap-4 border-b border-[#f1efec] py-2 last:border-0">
            <span>{t.change}</span>{t.outcome ? <Tag tone={OUTCOME[t.outcome].tone} icon={OUTCOME[t.outcome].icon}>{OUTCOME[t.outcome].name}</Tag> : <span className="shrink-0 text-soft">Can&apos;t be tested</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

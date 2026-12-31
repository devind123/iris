import { Check as Tick, Minus, X } from "lucide-react";
import { Section } from "@/components/ui/section";
import { Tag } from "@/components/ui/tag";
import type { Check } from "@/engine/assess";
import { cn } from "@/lib/utils";

const ORDER = ["fired", "open", "clear", "na"] as const;
type Row = { key: string; name: string; note: string | null; actual: string; limit: string; state: "failed" | "open" | "passed" | "na" };

const none = (text: string) => (text === "none" ? "None" : text);
/** One row for each figure a rule looks at, so the claims rule has two. What failed or is open comes first. */
const rowsOf = (checks: Check[]): Row[] => ORDER.flatMap((status) => checks.filter((c) => c.status === status)).flatMap((c): Row[] => {
  if (c.limits.length) return c.limits.map((l): Row => ({ key: l.name, name: l.name, note: null, actual: none(l.actual), limit: none(l.limit), state: l.ok ? "passed" : "failed" })).toSorted((a, b) => Number(a.state !== "failed") - Number(b.state !== "failed"));
  const state = c.status === "fired" ? "failed" : c.status === "clear" ? "passed" : c.status;
  return [{ key: c.rule, name: c.label, note: state === "open" ? `Not known yet${c.detail ? `: ${c.detail}` : ""}` : c.detail, actual: "", limit: "", state }];
});

/** Every rule in the appetite guide: the file's own figure beside the limit. */
export function Checks({ checks, version }: { checks: Check[]; version: string }) {
  return (
    <Section id="rules" className="scroll-mt-8" title="Rules" about={`Appetite guide version ${version}, written by us for this demo. Tarnfield's own guide would replace it.`}>
      <div className="overflow-hidden rounded-xl bg-white shadow-lift">
        <table className="w-full text-left text-[15px] tabular-nums">
          <thead className="border-b bg-paper text-[13px] text-soft">
            <tr>{["Rule", "This file", "Limit", "Result"].map((h) => <th key={h} className={cn("h-10 pr-4 font-normal first:pl-5 last:w-px last:pr-5", h === "Limit" && "hidden sm:table-cell")}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rowsOf(checks).map((r) => (
              <tr key={r.key} className="border-b border-[#f1efec] last:border-b-0">
                <th scope="row" className={cn("py-3 pr-4 pl-5 font-medium", r.state === "na" && "font-normal text-soft")}>
                  {r.name}{r.note ? <span className="block text-[13px] leading-5 font-normal text-soft">{r.note}</span> : null}
                </th>
                <td className={cn("py-3 pr-4", r.state === "failed" && "font-semibold text-decline")}>
                  {r.actual}{r.limit ? <span className="block text-[13px] font-normal text-soft sm:hidden">{r.limit === "None" ? "None allowed" : `Limit ${r.limit}`}</span> : null}
                </td>
                <td className="hidden py-3 pr-4 text-soft sm:table-cell">{r.limit}</td>
                <td className="py-3 pr-5 whitespace-nowrap"><Result state={r.state} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function Result({ state }: { state: Row["state"] }) {
  if (state === "na") return <Tag icon={Minus}>Not relevant</Tag>;
  if (state === "open") return <Tag tone="person">Open</Tag>;
  return state === "passed" ? <Tag tone="quote" icon={Tick}>Passed</Tag> : <Tag tone="decline" icon={X}>Failed</Tag>;
}

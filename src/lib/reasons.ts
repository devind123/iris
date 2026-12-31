import type { Gap } from "@/engine/assess";
import { isUnknown, type Maybe } from "@/engine/submission";
import { ACTION_LABEL, money } from "./format";
import { limitsBehind, sayLimits } from "./limits";
import { PEOPLE } from "./people";
import type { Action, Case, CaseData, Decider } from "./types";

/* Says why a file has its status, in a line or two. Every word comes from the
   saved assessment: the gap test's own ranges, the rules that fired, the facts. */

const WHY = { missing: " missing", uncertain: " unclear", conflict: ": documents disagree" } as const;

/** One gap and what testing it showed, such as "Storage shed build year missing. Tested 1900-2026: still quote." */
export function gapLine(gap: Gap): string {
  const name = [gap.subject?.split(",")[0], gap.field.toLowerCase()].filter(Boolean).join(" ");
  const start = `${name.charAt(0).toUpperCase()}${name.slice(1)}${WHY[gap.why]}.`;
  if (gap.mandatory || !gap.sweep) return `${start} ${gap.finding}`;
  const tried = gap.sweep.kind === "scale" ? gap.sweep.segments : gap.sweep.options;
  const routes = new Set(tried.map((x) => x.route)).size > 1;
  const says = (x: { outcome: Action; route: Decider }) => `${ACTION_LABEL[x.outcome].toLowerCase()}${routes ? ` by the ${PEOPLE[x.route].title === "CUO" ? "CUO" : PEOPLE[x.route].title.toLowerCase()}` : ""}`;
  const same = new Set(tried.map(says)).size === 1;
  if (gap.sweep.kind === "options") {
    const { options } = gap.sweep;
    return same ? `${start} Tested ${options.map((o) => o.label).join(" and ")}: still ${says(options[0])}.` : `${start} ${options.map((o) => `${o.label}: ${says(o)}`).join(". ")}.`;
  }
  const { segments } = gap.sweep;
  const last = segments.length - 1;
  const range = `Tested ${segments[0].from}-${segments[last].to}`;
  if (same) return `${start} ${range}: still ${says(segments[0])}.`;
  return `${start} ${range}: ${segments.map((x, i) => (i === 0 ? `${says(x)} up to ${x.to}` : i === last ? `${says(x)} from ${x.from}` : `${says(x)} ${x.from}-${x.to}`)).join(", ")}.`;
}

/** The first gap in full, and how many more there are. */
const gapLines = (gaps: Gap[]) => (gaps.length ? `${gapLine(gaps[0])}${gaps.length > 1 ? ` ${gaps.length - 1} more ${gaps.length === 2 ? "detail" : "details"} open.` : ""}` : "");

const more = (n: number) => (n > 1 ? `, +${n - 1} more` : "");
const SHORT = { missing: (f: string) => `${f} missing`, uncertain: (f: string) => `${f} unclear`, conflict: (f: string) => `Documents disagree on ${f.toLowerCase()}` } as const;

/** The same reason in a few words, for a table row. The full one is a hover away. */
export function shortReason(data: CaseData): string {
  const a = data.assessment;
  if (!a) return "";
  const holds = a.gaps.filter((g) => g.result === "blocking");
  if (holds.length) return SHORT[holds[0].why](holds[0].field) + more(holds.length);
  const { failed } = limitsBehind(a.checks);
  if (failed.length) {
    const [first] = failed;
    const fact = first.says.replace(/ \([^)]*\)/g, "");
    return `${fact.charAt(0).toUpperCase()}${fact.slice(1)}${first.limit === "none" ? "" : `, limit ${first.limit}`}${more(failed.length)}`;
  }
  const open = a.gaps.filter((g) => g.result === "non_blocking");
  return open.length ? `${SHORT[open[0].why](open[0].field)}, no effect` : "Meets every rule";
}

/** The rule or fact behind a file's status. */
export function reasonFor({ data }: Pick<Case, "data">): string {
  const a = data.assessment;
  if (!a) return "";
  const blocking = a.gaps.filter((g) => g.result === "blocking");
  if (blocking.length || !a.recommendation) return gapLines(blocking);
  const { failed, passed } = limitsBehind(a.checks);
  const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const rule = failed.length ? `${capital(sayLimits(failed))}.${passed.length ? ` Passed: ${sayLimits(passed)}.` : ""}` : "";
  const open = gapLines(a.gaps.filter((g) => g.result === "non_blocking"));
  return [rule, open].filter(Boolean).join(" ") || `Meets all ${a.checks.filter((c) => c.status === "clear").length} rules that apply. Nothing missing.`;
}

const candidates = <V,>(value: Maybe<V>): V[] | null => (!isUnknown(value) ? [value] : value.evidence && value.readings?.length ? value.readings : null);

/** The insured value, or every total it could be while a value is unresolved. */
export function valueLabel(data: CaseData): string {
  let totals = [0];
  let open = false;
  for (const b of data.submission?.buildings ?? []) {
    const values = candidates(b.value);
    if (!values) { open = true; continue; }
    totals = [...new Set(totals.flatMap((t) => values.map((v) => t + v)))];
  }
  if (!data.submission?.buildings.length) return data.tiv ? money(data.tiv) : "Not known";
  totals.sort((x, y) => x - y);
  const labels = [...new Set(totals.map(money))];
  const known = labels.length > 4 ? `${labels[0]} to ${labels.at(-1)}` : labels.join(" or ");
  return open ? (totals.at(-1) === 0 ? "Not known" : `${known} plus an unknown value`) : known;
}

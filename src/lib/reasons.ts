import type { Gap } from "@/engine/assess";
import { yearsBefore } from "@/engine/evaluate";
import { CURRENT_RULES } from "@/engine/rules";
import { isUnknown, type Maybe } from "@/engine/submission";
import { ACTION_LABEL, money } from "./format";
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

/** The claims the decline rule counts, as a fact. */
function claimsFact(data: CaseData): string {
  const s = data.submission;
  if (!s || isUnknown(s.claims) || isUnknown(s.startDate)) return "";
  const from = yearsBefore(s.startDate, CURRENT_RULES.claims.years);
  const counted = s.claims.filter((c) => !isUnknown(c.date) && c.date >= from);
  const paid = counted.reduce((n, c) => n + (isUnknown(c.paid) ? 0 : c.paid), 0);
  return `${counted.length} ${counted.length === 1 ? "claim" : "claims"}, ${money(paid)} paid. `;
}

/** The rule or fact behind a file's status. */
export function reasonFor({ data, decision }: Pick<Case, "data" | "decision">): string {
  const a = data.assessment;
  if (!a) return "";
  const blocking = a.gaps.filter((g) => g.result === "blocking");
  if (blocking.length || !a.recommendation) return gapLines(blocking);
  const rec = a.recommendation.action;
  const fired = a.checks.filter((c) => c.status === "fired" && (rec === "decline") === (c.rule === "claims"));
  const rule = fired.map((c) => (c.rule === "claims" ? `${claimsFact(data)}Limit: ${c.label.charAt(0).toLowerCase()}${c.label.slice(1)}.` : `Rule not met: ${c.label.charAt(0).toLowerCase()}${c.label.slice(1)}${c.detail ? ` (${c.detail})` : ""}.`)).join(" ");
  const open = gapLines(a.gaps.filter((g) => g.result === "non_blocking"));
  const why = [rule, open].filter(Boolean).join(" ") || `Meets all ${a.checks.length} appetite rules. Nothing missing.`;
  return decision && decision.action !== rec ? `Iris recommended ${ACTION_LABEL[rec].toLowerCase()}. ${why}` : why;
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
  if (!data.submission?.buildings.length) return money(data.tiv);
  totals.sort((x, y) => x - y);
  const labels = [...new Set(totals.map(money))];
  const known = labels.length > 4 ? `${labels[0]} to ${labels.at(-1)}` : labels.join(" or ");
  return open ? (totals.at(-1) === 0 ? "Not known" : `${known} plus an unknown value`) : known;
}

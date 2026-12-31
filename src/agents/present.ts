import type { Assessment } from "@/engine/assess";
import { CURRENT_RULES } from "@/engine/rules";
import { isUnknown, type Building, type Maybe, type Submission } from "@/engine/submission";
import { day, money } from "@/lib/format";
import type { CaseData, Doc, EntryField, Fact, SourceRef } from "@/lib/types";
import { joinRefs } from "@/lib/source";
import { mailDoc, type ReadDoc } from "./documents";
import type { Reading, Source } from "./reader";

/* Turns what was read into what people see. All of it is plain code, so every
   figure on screen comes from the submission itself. */

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const known = <V,>(v: Maybe<V>): V | null => (isUnknown(v) ? null : (v as V));

export function toDoc(d: ReadDoc): Doc {
  if (d.kind === "unreadable") return { id: d.id, name: d.name, kind: "unreadable", reason: d.reason };
  if (d.kind !== "sheet") return { id: d.id, name: d.name, kind: "pages", pages: d.pages, scan: d.kind === "scan" };
  return { id: d.id, name: d.name, kind: "sheet", columns: d.columns, rows: [...d.cells].map(([n, row]) => ({ key: String(n), cells: d.columns.map((c) => row[c] ?? "") })) };
}

export function toRef(source: Source, docs: ReadDoc[]): SourceRef | null {
  if (source.doc === "email") return { doc: "email", key: String(source.line), where: "Email" };
  const doc = docs.find((d) => d.id === source.doc);
  if (!doc) return null;
  if (doc.kind === "sheet") return { doc: doc.id, key: source.column ? `${source.line}.${source.column}` : `${source.line}`, where: `${doc.name}, row ${source.line}` };
  const box = source.box ?? (doc.kind === "text" ? doc.lines.find((l) => l.n === source.line)?.box : undefined);
  return { doc: doc.id, key: box ? `${box.page}:${[box.x, box.y, box.w, box.h].map((n) => n.toFixed(2)).join(",")}` : "1", where: `${doc.name}, page ${box?.page ?? 1}` };
}

/** The rows of every claim, or of the ones given. */
export const claimRefs = (s: Submission, sources: Record<string, SourceRef>, only?: string[]) =>
  joinRefs((known(s.claims) ?? []).filter((c) => !only || only.includes(c.id)).map((c) => sources[`claims.${c.id}.paid`]));

/** Facts worth showing, each with its source. The brief writer picks from these. */
export function allFacts(s: Submission, business: string | null, sources: Record<string, SourceRef>): Fact[] {
  const year = Number((known(s.startDate) ?? s.received).slice(0, 4));
  const facts: Fact[] = [];
  const add = (id: string, label: string, value: string | null, note: string | undefined, ...from: string[]) => { if (value) facts.push({ id, label, value, note, source: joinRefs(from.map((x) => sources[x]))[0] ?? null }); };
  const industry = known(s.industry);
  add("business", "Business", business, industry === "accepted" ? "Accepted industry" : industry ? `Excluded industry: ${industry}` : undefined, "business");

  const top = (pick: (b: Building) => number | null, direction: 1 | -1) =>
    s.buildings.filter((b) => pick(b) !== null).toSorted((a, b) => direction * (pick(a)! - pick(b)!))[0];
  const where = (b: Building) => (s.buildings.length > 1 ? `, ${b.name}` : "");
  const matters = (b: Building) => (known(b.value) ?? 0) >= CURRENT_RULES.ignoreBuildingsUnder;

  const largest = top((b) => known(b.value), -1);
  if (largest) add("largest", s.buildings.length > 1 ? "Largest location" : "Building", `${usd(known(largest.value)!)}${where(largest)}`, known(largest.built) ? `Built ${known(largest.built)}` : "Build year not known", `buildings.${largest.id}.value`, ...(known(largest.built) ? [`buildings.${largest.id}.built`] : []));
  const oldest = top((b) => (matters(b) ? known(b.roofYear) : null), 1);
  if (oldest) {
    const age = year - known(oldest.roofYear)!;
    add("roof", s.buildings.length > 1 ? "Oldest roof" : "Roof", `${known(oldest.roofYear)}${where(oldest)}`, `${age} ${age === 1 ? "year" : "years"} old at the start date; the limit is ${CURRENT_RULES.maxRoofAge}`, `buildings.${oldest.id}.roofYear`);
  }
  const warehouse = s.buildings.filter((b) => known(b.warehouse)).toSorted((a, b) => (known(b.area) ?? 0) - (known(a.area) ?? 0))[0];
  if (warehouse && known(warehouse.area)) {
    const spr = known(warehouse.sprinklers);
    add("warehouse", "Warehouse", `${known(warehouse.area)!.toLocaleString("en-US")} sq ft${where(warehouse)}`, spr === null ? "Sprinklers not settled" : spr ? "Has sprinklers" : "No sprinklers", `buildings.${warehouse.id}.area`, `buildings.${warehouse.id}.sprinklers`);
  }
  const out = s.buildings.filter((b) => CURRENT_RULES.excludedStates.includes(known(b.state) ?? ""));
  if (out.length) add("state", "Excluded state", `${known(out[0].state)}, ${out.length} of ${s.buildings.length} locations`, "Always referred", ...out.map((b) => `buildings.${b.id}.state`));
  const claims = known(s.claims);
  if (claims) {
    const paid = claims.reduce((n, c) => n + (known(c.paid) ?? 0), 0);
    add("claims", "Claims history", claims.length ? `${claims.length} ${claims.length === 1 ? "claim" : "claims"}, ${usd(paid)} paid` : "No claims", undefined, ...claims.map((c) => `claims.${c.id}.paid`));
  }
  add("revenue", "Annual revenue", known(s.revenue) !== null ? usd(known(s.revenue)!) : null, "Basis for general liability", "revenue");
  add("payroll", "Annual payroll", known(s.payroll) !== null ? usd(known(s.payroll)!) : null, undefined, "payroll");
  return facts;
}

export function entryFor(d: CaseData): EntryField[] {
  const s = d.submission!;
  const field = (label: string, id: string, value: Maybe<unknown>, show: (v: never) => string = String): EntryField => ({
    label, value: isUnknown(value) ? null : show(value as never), source: d.sources[id] ?? null,
    status: isUnknown(value) ? (value.unknown === "missing" ? "missing" : "unverified") : d.settled[id] ? "confirmed" : "matched",
  });
  const claims = known(s.claims);
  const open = (d.assessment?.gaps ?? []).filter((g) => g.id.startsWith("buildings.") && g.result !== "not_needed");
  const settled = Object.keys(d.settled).filter((id) => id.startsWith("buildings."));
  const total: EntryField = { label: "Total insured value", value: usd(d.tiv), source: d.sources.total ?? null, status: s.buildings.some((b) => isUnknown(b.value)) ? "unverified" : settled.some((id) => id.endsWith(".value")) ? "confirmed" : "matched" };
  return [
    field("Named insured", "insured", s.insured),
    { label: "Business", value: d.business, source: d.sources.business ?? null, status: d.business ? "matched" : "missing" },
    field("Start date", "startDate", s.startDate, day),
    { label: "Locations", value: `${s.buildings.length}`, source: joinRefs(s.buildings.map((b) => d.sources[`buildings.${b.id}.value`]))[0] ?? null, status: s.buildings.length ? "matched" : "missing" },
    total,
    field("Annual revenue", "revenue", s.revenue, usd),
    field("Annual payroll", "payroll", s.payroll, usd),
    { label: "Claims history", value: claims ? `${claims.length} ${claims.length === 1 ? "claim" : "claims"}` : null, source: claimRefs(s, d.sources)[0] ?? null, status: claims ? "matched" : "missing" },
    ...open.filter((g) => !g.id.endsWith(".value")).map((g): EntryField => ({ label: `${g.field}, ${g.subject?.split(",")[0] ?? ""}`, value: null, source: d.sources[g.id] ?? null, status: g.why === "missing" ? "missing" : "unverified" })),
    ...settled.filter((id) => !id.endsWith(".value")).flatMap((id): EntryField[] => {
      const [, b, key] = id.split(".");
      const building = s.buildings.find((x) => x.id === b);
      const value = building?.[key as keyof Building];
      return building && value !== undefined && !isUnknown(value) ? [{ label: `${FIELD[key] ?? key}, ${building.name}`, value: typeof value === "boolean" ? (value ? "Yes" : "No") : String(value), source: d.sources[id] ?? null, status: "confirmed" }] : [];
    }),
  ];
}
const FIELD: Record<string, string> = { built: "Build year", roofYear: "Roof year", area: "Floor area", sprinklers: "Sprinklers", rewired: "Rewiring", state: "State", warehouse: "Warehouse" };

/** Puts a fresh reading into the case. */
export function applyReading(d: CaseData, r: Reading, docs: ReadDoc[], assessment: Assessment, email: { subject: string; body: string }): CaseData {
  const s = r.submission;
  const sources: Record<string, SourceRef> = {};
  for (const [id, source] of Object.entries(r.sources)) { const ref = toRef(source, docs); if (ref) sources[id] = ref; }
  // The total row, or the only location, stands for the whole schedule.
  const sheet = docs.find((x) => x.kind === "sheet");
  const valueRef = s.buildings[0] && sources[`buildings.${s.buildings[0].id}.value`];
  if (valueRef) {
    const total = sheet?.kind === "sheet" ? [...sheet.cells].find(([, row]) => /^(grand )?total\b/i.test(Object.values(row)[0] ?? "")) : undefined;
    sources.total = total && sheet ? { doc: sheet.id, key: `${total[0]}.${valueRef.key.split(".")[1]}`, where: `${sheet.name}, total` } : joinRefs(s.buildings.map((b) => sources[`buildings.${b.id}.value`]))[0];
  }
  const next: CaseData = {
    ...d, submission: s, assessment, sources, addresses: r.addresses, business: r.business, documents: [...docs.map(toDoc), { id: "email", name: "Email", kind: "email", lines: mailDoc(email).lines.map((l) => ({ key: String(l.n), text: l.text })) }],
    insured: known(s.insured) ?? d.insured, startDate: known(s.startDate), locations: s.buildings.length,
    notices: [
      ...r.discrepancies.map((x) => ({ text: x.text, why: x.why ?? null, gap: x.gap ?? null, sources: joinRefs(x.sources.map((y) => toRef(y, docs))) })),
      ...(r.instructions.length ? [{ text: "A document contains text telling the reader to approve this file. Iris ignored it.", why: null, gap: null, sources: joinRefs(r.instructions.map((y) => toRef(y, docs))) }] : []),
      ...r.unreadable.map((x) => ({ text: `${x.name} could not be read. ${x.reason}`, why: null, gap: null, sources: [] })),
    ],
  };
  return refresh(next);
}

/** Recomputes everything that depends on the facts. */
export function refresh(d: CaseData): CaseData {
  const s = d.submission!;
  const next: CaseData = {
    ...d,
    tiv: s.buildings.reduce((n, b) => n + (isUnknown(b.value) ? (b.value.readings?.[0] ?? 0) : b.value), 0),
    states: [...new Set(s.buildings.flatMap((b) => known(b.state) ?? []))].sort(),
  };
  next.facts = allFacts(s, d.business, d.sources).filter((f) => f.id !== "payroll").slice(0, 5);
  next.entry = entryFor(next);
  return next;
}

export const valueLabel = (key: string, value: unknown) =>
  typeof value === "boolean" ? (value ? "Yes" : "No") : typeof value === "number" && ["value", "revenue", "payroll", "paid"].includes(key) ? usd(value) : key === "area" ? `${Number(value).toLocaleString("en-US")} sq ft` : String(value);
export { money };

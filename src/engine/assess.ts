import { LIMITS } from "@/lib/authority";
import { ACTION_LABEL, money } from "@/lib/format";
import { limitsBehind, sayLimits, type Limit } from "@/lib/limits";
import type { Action, Decider } from "@/lib/types";
import { claimsDecline, evaluateBuilding, FIRED, outcomeOf, yearsBefore, type Outcome, type RuleId } from "./evaluate";
import { CURRENT_RULES, type Rules } from "./rules";
import { isUnknown, type Building, type Claim, type KnownBuilding, type KnownClaim, type Maybe, type Submission, type Unknown } from "./submission";

/** Above this many combinations we stop testing and treat the open gaps as blocking. */
const MAX_COMBINATIONS = 50_000;
const EARLIEST_YEAR = 1900;

type GapResult = "blocking" | "non_blocking" | "not_needed";
export type Sweep =
  | { kind: "scale"; segments: { from: number; to: number; outcome: Action; route: Decider }[] }
  | { kind: "options"; options: { label: string; outcome: Action; route: Decider }[] };

export type Gap = {
  id: string;
  field: string;
  /** The building it belongs to, when there is one. */
  subject: string | null;
  why: Unknown<never>["unknown"];
  result: GapResult;
  mandatory: boolean;
  finding: string;
  evidence: string | null;
  sweep: Sweep | null;
};

export type Check = {
  rule: RuleId; label: string;
  /** "na" means nothing in this file is the kind of thing the rule is about. */
  status: "clear" | "fired" | "open" | "na";
  /** What is still open, or why the rule doesn't apply. */
  detail: string | null;
  /** The file's own figures against the guide's, where they are known. */
  limits: Limit[];
};

export type Assessment = {
  rulesVersion: string;
  /** Null while a blocking gap is open: Iris doesn't guess. */
  recommendation: { action: Action; route: Decider; /** The full reason, with every figure. */ reason: string; /** The same without the figures, for where they are listed beside it. */ short: string } | null;
  gaps: Gap[];
  checks: Check[];
  combinations: number;
  /** True when there were too many combinations to test. */
  capped: boolean;
};

/** One open question: where it sits, and values that cover every way the rules could treat it. */
type Open = {
  id: string;
  key: string;
  field: string;
  subject: string | null;
  at: { building: number } | { claim: number } | "file";
  raw: Unknown<unknown>;
  mandatory: boolean;
  values: { value: unknown; label: string }[];
  years?: [number, number];
};

const uniq = <T,>(items: T[]) => [...new Set(items)];
const number = (n: number) => n.toLocaleString("en-US");
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/* ---------- 1. find the gaps, and the values worth testing ---------- */

function findOpen(s: Submission, rules: Rules, dates: string[]): Open[] {
  const open: Open[] = [];
  const add = (o: Omit<Open, "raw" | "values" | "subject" | "mandatory"> & { subject?: string | null; mandatory?: boolean }, value: Maybe<unknown>,
    values: { value: unknown; label: string }[], label: (v: never) => string = String) => {
    if (!isUnknown(value)) return;
    // Readings narrow the test only when something in the documents supports them.
    const readings = value.evidence && value.readings?.length ? value.readings.map((v) => ({ value: v, label: label(v as never) })) : null;
    open.push({ subject: null, mandatory: false, ...o, raw: value, values: readings ?? values, years: readings ? undefined : o.years });
  };
  /** Both sides of every threshold inside the range the evidence allows. */
  const year = (value: Maybe<number>, thresholds: number[], floor = EARLIEST_YEAR) => {
    const cap = Number(s.received.slice(0, 4));
    const range = isUnknown(value) && value.evidence ? value.range : undefined;
    const max = Math.max(EARLIEST_YEAR, Math.min(cap, range?.max ?? cap));
    const min = Math.min(max, Math.max(floor, range?.min ?? floor));
    const points = uniq([min, ...thresholds.flatMap((t) => [t - 1, t]), max]).filter((y) => y >= min && y <= max).sort((a, b) => a - b);
    return { years: [min, max] as [number, number], values: points.map((y) => ({ value: y, label: String(y) })) };
  };
  const yesNo = [{ value: true, label: "Yes" }, { value: false, label: "No" }];

  add({ id: "insured", key: "insured", field: "Insured name", at: "file", mandatory: true }, s.insured, [{ value: "", label: "Any name" }]);
  add({ id: "startDate", key: "startDate", field: "Start date", at: "file" }, s.startDate, dates.map((d) => ({ value: d, label: d })));
  add({ id: "industry", key: "industry", field: "Industry", at: "file" }, s.industry,
    [{ value: "accepted", label: "An accepted industry" }, { value: rules.excludedIndustries[0], label: "An excluded industry" }], (v: string) => (v === "accepted" ? "An accepted industry" : v));
  add({ id: "revenue", key: "revenue", field: "Annual revenue", at: "file" }, s.revenue,
    [{ value: rules.maxRevenue, label: `${money(rules.maxRevenue)} or less` }, { value: rules.maxRevenue + 1, label: `Over ${money(rules.maxRevenue)}` }], money);
  add({ id: "payroll", key: "payroll", field: "Annual payroll", at: "file" }, s.payroll, [{ value: 0, label: "Any amount" }], money);

  const blank = (paid: number): KnownClaim => ({ id: "assumed", date: s.received, paid });
  add({ id: "claims", key: "claims", field: "Claims history", at: "file", mandatory: true }, s.claims, [
    { value: [], label: "No claims" },
    { value: Array.from({ length: rules.claims.declineCount }, () => blank(0)), label: `${rules.claims.declineCount} or more claims` },
    { value: [blank(rules.claims.declinePaidOver + 1)], label: `Over ${money(rules.claims.declinePaidOver)} paid` },
  ], (v: Claim[]) => `${v.length} claims`);
  if (!isUnknown(s.claims)) {
    s.claims.forEach((c, i) => {
      const at = { claim: i };
      add({ id: `claims.${c.id}.paid`, key: "paid", field: "Amount paid", subject: `Claim ${i + 1}`, at }, c.paid,
        [{ value: 0, label: "A small amount" }, { value: rules.claims.declinePaidOver + 1, label: `Over ${money(rules.claims.declinePaidOver)}` }], money);
      add({ id: `claims.${c.id}.date`, key: "date", field: "Date", subject: `Claim ${i + 1}`, at }, c.date,
        [{ value: s.received, label: `In the last ${rules.claims.years} years` }, { value: yearsBefore(s.received, rules.claims.years + 2), label: "Earlier" }]);
    });
  }

  s.buildings.forEach((b, i) => {
    const base = { subject: isUnknown(b.value) ? b.name : `${b.name}, ${money(b.value)}`, at: { building: i } };
    const id = (key: keyof Building) => ({ ...base, id: `buildings.${b.id}.${key}`, key });
    const roofLimits = dates.map((d) => Number(d.slice(0, 4)) - rules.maxRoofAge);
    const built = year(b.built, [rules.rewiringBefore]);
    // A roof can't be older than its building.
    const roof = year(b.roofYear, roofLimits, isUnknown(b.built) ? EARLIEST_YEAR : Math.max(EARLIEST_YEAR, b.built));

    add({ ...id("value"), field: "Insured value", mandatory: true }, b.value, [
      { value: 0, label: `Under ${money(rules.ignoreBuildingsUnder)}` },
      { value: rules.ignoreBuildingsUnder, label: money(rules.ignoreBuildingsUnder) },
      { value: LIMITS.underwriter + 1, label: `Over ${money(LIMITS.underwriter)}` },
      { value: LIMITS.senior + 1, label: `Over ${money(LIMITS.senior)}` },
    ], money);
    add({ ...id("state"), field: "State" }, b.state, [{ value: "", label: "An accepted state" }, { value: rules.excludedStates[0], label: "An excluded state" }]);
    add({ ...id("built"), field: "Build year", years: built.years }, b.built, built.values);
    add({ ...id("roofYear"), field: "Roof year", years: roof.years }, b.roofYear, roof.values);

    // These only exist as questions when another fact makes them relevant.
    const couldBeWarehouse = b.warehouse !== false;
    const couldBeLarge = isUnknown(b.area) || b.area > rules.warehouseArea;
    const couldBeOld = isUnknown(b.built) ? built.years[0] < rules.rewiringBefore : b.built < rules.rewiringBefore;
    if (couldBeLarge && b.sprinklers !== true) add({ ...id("warehouse"), field: "Building use" }, b.warehouse, [{ value: true, label: "Warehouse" }, { value: false, label: "Something else" }]);
    if (couldBeWarehouse) {
      add({ ...id("area"), field: "Floor area" }, b.area,
        [{ value: rules.warehouseArea, label: `${number(rules.warehouseArea)} sq ft or less` }, { value: rules.warehouseArea + 1, label: `Over ${number(rules.warehouseArea)} sq ft` }], (v: number) => `${number(v)} sq ft`);
      if (couldBeLarge) add({ ...id("sprinklers"), field: "Sprinklers" }, b.sprinklers, yesNo, (v: boolean) => (v ? "Yes" : "No"));
    }
    if (couldBeOld) add({ ...id("rewired"), field: "Rewiring" }, b.rewired, yesNo, (v: boolean) => (v ? "Yes" : "No"));
  });
  return open;
}

/* ---------- 2. try combinations and see which gaps change the result ---------- */

/** Every combination of the gaps' values, as one flat list of results. */
function enumerate<R>(gaps: Open[], run: (values: Map<string, unknown>) => R) {
  const size = gaps.reduce((n, g) => n * g.values.length, 1);
  const values = new Map<string, unknown>();
  const results: R[] = new Array(size);
  const assign = (index: number) => {
    let rest = index;
    for (const g of gaps) {
      values.set(g.id, g.values[rest % g.values.length].value);
      rest = Math.floor(rest / g.values.length);
    }
    return values;
  };
  for (let i = 0; i < size; i++) results[i] = run(assign(i));

  /** The first combination where changing only this gap changes the result, or -1. */
  const matters = (gap: Open, same: (a: R, b: R) => boolean) => {
    const at = gaps.indexOf(gap);
    const stride = gaps.slice(0, at).reduce((n, g) => n * g.values.length, 1);
    for (let i = 0; i < size; i++) {
      const digit = Math.floor(i / stride) % gap.values.length;
      if (digit > 0 && !same(results[i], results[i - digit * stride])) return i;
    }
    return -1;
  };
  return { size, results, matters, assign: (i: number) => new Map(assign(i)) };
}

export function assess(s: Submission, rules: Rules = CURRENT_RULES): Assessment {
  // Without a start date we test the arrival date and a year later, which covers everything between.
  const dates = isUnknown(s.startDate) ? [s.received, yearsBefore(s.received, -1)] : [s.startDate];
  const open = findOpen(s, rules, dates);
  const first = new Map(open.map((g) => [g.id, g.values[0].value]));
  const pick = <V,>(value: Maybe<V>, id: string, from: Map<string, unknown>): V =>
    isUnknown(value) ? ((from.has(id) ? from.get(id) : first.get(id)) as V) : value;

  // A field nobody needs to ask about can't fire its rule, so any value works. These are safe ones.
  const building = (b: Building, from: Map<string, unknown>): KnownBuilding => {
    const get = <K extends keyof Building>(key: K) => pick(b[key] as Maybe<unknown>, `buildings.${b.id}.${key}`, from);
    return {
      id: b.id, name: b.name, value: get("value"), state: get("state"), built: get("built"), roofYear: get("roofYear"),
      area: get("area") ?? 0, warehouse: get("warehouse") ?? false, sprinklers: get("sprinklers") ?? true, rewired: get("rewired") ?? true,
    } as KnownBuilding;
  };
  const claims = (from: Map<string, unknown>): KnownClaim[] =>
    pick(s.claims, "claims", from).map((c) => ({ id: c.id, date: pick(c.date, `claims.${c.id}.date`, from), paid: pick(c.paid, `claims.${c.id}.paid`, from) }));
  const dateIn = (from: Map<string, unknown>) => pick(s.startDate, "startDate", from);

  // Step one, building by building: which gaps can change anything about their own building?
  const startGap = open.filter((g) => g.id === "startDate");
  const local = s.buildings.map((b, i) => {
    const gaps = [...startGap, ...open.filter((g) => typeof g.at === "object" && "building" in g.at && g.at.building === i)];
    const run = enumerate(gaps, (from) => {
      const known = building(b, from);
      return { fired: evaluateBuilding(known, dateIn(from), rules), value: known.value };
    });
    const always = run.results.reduce((bits, r) => bits & r.fired, ~0);
    const ever = run.results.reduce((bits, r) => bits | r.fired, 0);
    return { gaps, run, always, ever, certain: run.results.every((r) => r.fired !== 0) };
  });
  const industryOut = !isUnknown(s.industry) && rules.excludedIndustries.includes(s.industry);
  const revenueOut = !isUnknown(s.revenue) && s.revenue > rules.maxRevenue;
  // One certain exception means refer whatever else we learn, so only values still matter.
  const certain = industryOut || revenueOut || local.some((l) => l.certain);

  const relevant = open.filter((g) => {
    if (g.values.length < 2) return false;
    if (g.id === "startDate") return !certain;
    if (typeof g.at === "object" && "building" in g.at) {
      return local[g.at.building].run.matters(g, (a, b) => a.value === b.value && (certain || (a.fired !== 0) === (b.fired !== 0))) >= 0;
    }
    return !certain;
  });

  // Step two, the whole file: combine what is left and compare the final outcome.
  const touched = new Set(relevant.flatMap((g) => (typeof g.at === "object" && "building" in g.at ? [g.at.building] : [])));
  const moving = relevant.some((g) => g.id === "startDate");
  const settled = s.buildings.map((b) => building(b, first));
  const outcome = (from: Map<string, unknown>): Outcome => {
    const asOf = dateIn(from);
    let exception = certain || rules.excludedIndustries.includes(pick(s.industry, "industry", from)) || pick(s.revenue, "revenue", from) > rules.maxRevenue;
    let total = 0;
    s.buildings.forEach((b, i) => {
      const known = touched.has(i) ? building(b, from) : settled[i];
      total += known.value;
      if (!exception && (touched.has(i) || moving || local[i].always !== 0)) exception = evaluateBuilding(known, asOf, rules) !== 0;
    });
    return outcomeOf(exception, claimsDecline(claims(from), asOf, rules), total);
  };
  const size = relevant.reduce((n, g) => n * g.values.length, 1);
  const capped = size > MAX_COMBINATIONS;
  const whole = capped ? null : enumerate(relevant, outcome);
  const same = (a: Outcome, b: Outcome) => a.action === b.action && a.route === b.route;

  const gaps = open.map((g): Gap => {
    // A name nobody could check can't change the rules, but no file can be decided without it.
    const mandatory = g.mandatory && (g.raw.unknown === "missing" || g.values.length < 2);
    const found = relevant.includes(g) ? (whole ? whole.matters(g, same) : 0) : -1;
    const changes = found >= 0;
    const result: GapResult = mandatory || changes ? "blocking" : rules.neededLater.includes(g.key) ? "non_blocking" : "not_needed";
    // Show the test in a situation where the gap matters, if there is one.
    const context = whole && changes ? whole.assign(found) : first;
    const at = (value: unknown) => outcome(new Map(context).set(g.id, value));
    // A building that step two skipped still has to be shown with its own value.
    const sweep = g.values.length < 2 ? null : buildSweep(g, relevant.includes(g) ? at : () => at(g.values[0].value));
    return {
      id: g.id, field: g.field, subject: g.subject, why: g.raw.unknown, result, mandatory, evidence: g.raw.evidence ?? null, sweep,
      finding: explain(g, { mandatory, changes, capped, sweep, others: relevant.length > 1, certain }, s, rules),
    };
  });
  if (!s.buildings.length) {
    gaps.unshift({ id: "buildings", field: "Locations", subject: null, why: "missing", result: "blocking", mandatory: true, evidence: null, sweep: null,
      finding: "No file can be decided without its locations and values. Only the broker can supply them." });
  }

  const checks = buildChecks(s, rules, { local, open, claims, dates, industryOut, revenueOut });
  const settledFile = !gaps.some((g) => g.result === "blocking");
  const final = settledFile ? outcome(first) : null;
  return {
    rulesVersion: rules.version,
    recommendation: final && { ...final, ...reasonFor(final, checks, gaps) },
    gaps, checks, capped,
    combinations: capped ? 0 : size,
  };
}

/* ---------- 3. say it in words ---------- */

function buildSweep(g: Open, at: (value: unknown) => Outcome): Sweep {
  if (!g.years) return { kind: "options", options: g.values.map((v) => { const o = at(v.value); return { label: v.label, outcome: o.action, route: o.route }; }) };
  // The result can only change at a year the rules look at, and those are the values we test.
  const segments: Extract<Sweep, { kind: "scale" }>["segments"] = [];
  for (const [i, { value }] of g.values.entries()) {
    const [from, to] = [Number(value), i + 1 < g.values.length ? Number(g.values[i + 1].value) - 1 : g.years[1]];
    const o = at(from);
    const last = segments[segments.length - 1];
    if (last && last.outcome === o.action && last.route === o.route) last.to = to;
    else segments.push({ from, to, outcome: o.action, route: o.route });
  }
  return { kind: "scale", segments };
}

type Found = { mandatory: boolean; changes: boolean; capped: boolean; sweep: Sweep | null; others: boolean; certain: boolean };

function explain(g: Open, f: Found, s: Submission, rules: Rules): string {
  if (f.mandatory) return "No file can be decided without this. Only the broker can supply it.";
  if (f.capped && f.changes) return "There are too many open details to test every combination, so this one holds the file.";
  const name = g.field.toLowerCase();
  if (!f.sweep) return "No rule uses this. The policy record needs it later.";
  if (!f.changes) {
    const outcome = ACTION_LABEL[f.sweep.kind === "scale" ? f.sweep.segments[0].outcome : f.sweep.options[0].outcome].toLowerCase();
    const every = f.sweep.kind === "scale" ? `Every ${name} from ${f.sweep.segments[0].from} to ${f.sweep.segments[f.sweep.segments.length - 1].to}` : "Every possible answer";
    if (f.others) return `${every} leads to the same place, whatever the other missing details turn out to be.`;
    const b = typeof g.at === "object" && "building" in g.at ? s.buildings[g.at.building] : null;
    const small = b && !isUnknown(b.value) && b.value < rules.ignoreBuildingsUnder;
    const because = f.certain ? ", because another rule already refers this file" : small ? `, because building rules ignore buildings under ${money(rules.ignoreBuildingsUnder)}` : "";
    return `${every} stays at ${outcome}${because}.`;
  }
  const routes = new Set((f.sweep.kind === "scale" ? f.sweep.segments : f.sweep.options).map((x) => x.route)).size > 1;
  const says = (x: { outcome: Action; route: Decider }) => `${ACTION_LABEL[x.outcome].toLowerCase()}${routes ? ` by the ${ROLE[x.route]}` : ""}`;
  const parts = f.sweep.kind === "scale"
    ? f.sweep.segments.map((x, i, all) => `${all.length === 1 ? "Any year" : i === 0 ? `${x.to} or earlier` : i === all.length - 1 ? `${x.from} or later` : `${x.from} to ${x.to}`} means ${says(x)}.`)
    : f.sweep.options.map((x) => `${x.label} means ${says(x)}.`);
  return `${parts.join(" ")}${f.others ? " This also depends on the other missing details." : ""}`;
}

const ROLE: Record<Decider, string> = { underwriter: "underwriter", senior: "senior underwriter", cuo: "CUO" };

function buildChecks(s: Submission, rules: Rules, x: {
  local: { always: number; ever: number }[]; open: Open[]; claims: (from: Map<string, unknown>) => KnownClaim[]; dates: string[]; industryOut: boolean; revenueOut: boolean;
}): Check[] {
  const usd = (n: number) => `$${number(n)}`;
  const at = <V,>(v: Maybe<V>): V | null => (isUnknown(v) ? null : v);
  const startDate = at(s.startDate);
  // Building rules skip small buildings, so those never count as something a rule applies to.
  const big = s.buildings.filter((b) => isUnknown(b.value) || b.value >= rules.ignoreBuildingsUnder);

  /** `about` is the buildings the rule is for. With none, the rule doesn't apply. */
  const onBuildings = (rule: RuleId, label: string, about: Building[], none: string, limits: (fired: Building[]) => Limit[]): Check => {
    const fired = s.buildings.filter((_, i) => x.local[i].always & FIRED[rule]);
    const could = s.buildings.filter((_, i) => x.local[i].ever & FIRED[rule]);
    if (fired.length) return { rule, label, status: "fired", detail: null, limits: limits(fired) };
    if (could.length) return { rule, label, status: "open", detail: names(could), limits: [] };
    return about.length ? { rule, label, status: "clear", detail: null, limits: limits([]) } : { rule, label, status: "na", detail: none, limits: [] };
  };
  /** For rules that allow none: how many of the buildings break it. */
  const count = (name: string, about: Building[], unit: string) => (fired: Building[]): Limit[] => {
    const actual = `${fired.length} of ${about.length}`;
    return [{ name, actual: fired.length ? `${actual} (${names(fired)})` : actual, limit: "none", ok: !fired.length, says: `${actual} ${unit}${fired.length ? ` (${names(fired)})` : ""}` }];
  };
  const simple = (rule: RuleId, label: string, out: boolean, unknown: boolean, limits: Limit[]): Check =>
    ({ rule, label, status: out ? "fired" : unknown ? "open" : "clear", detail: null, limits: unknown ? [] : limits });

  const roofs = big.flatMap((b) => { const y = at(b.roofYear); return y === null ? [] : [{ name: b.name, year: y }]; }).sort((a, b) => a.year - b.year);
  const roofAge = (): Limit[] => {
    if (!startDate || !roofs.length) return [];
    const age = Number(startDate.slice(0, 4)) - roofs[0].year;
    const actual = `${age} ${age === 1 ? "year" : "years"}`;
    return [{ name: `Oldest roof${s.buildings.length > 1 ? `, ${roofs[0].name}` : ""}`, actual, limit: `${rules.maxRoofAge} years`, ok: age <= rules.maxRoofAge, says: `oldest roof ${actual}${s.buildings.length > 1 ? ` (${roofs[0].name})` : ""}` }];
  };
  const warehouses = big.filter((b) => b.warehouse !== false && (isUnknown(b.area) || b.area > rules.warehouseArea));
  const smaller = big.flatMap((b) => { const a = at(b.area); return b.warehouse === true && a !== null ? [{ name: b.name, area: a }] : []; }).sort((a, b) => b.area - a.area)[0];
  const old = big.filter((b) => isUnknown(b.built) || b.built < rules.rewiringBefore);
  const oldest = big.map((b) => at(b.built)).filter((y) => y !== null).sort((a, b) => a - b)[0];

  const claimGaps = x.open.filter((g) => g.id.startsWith("claims") || g.id === "startDate");
  const claimSize = claimGaps.reduce((n, g) => n * g.values.length, 1);
  const declines = claimSize > MAX_COMBINATIONS ? [true, false]
    : enumerate(claimGaps, (from) => claimsDecline(x.claims(from), (from.get("startDate") as string | undefined) ?? x.dates[0], rules)).results;
  const claimLimits = (): Limit[] => {
    const list = at(s.claims);
    if (!list || !startDate) return [];
    const since = yearsBefore(startDate, rules.claims.years);
    const counted = list.filter((c) => !isUnknown(c.date) && c.date >= since);
    const paid = counted.reduce((n, c) => n + (at(c.paid) ?? 0), 0);
    // An unread date or amount means the true figure can only be higher.
    const dateOpen = list.some((c) => isUnknown(c.date));
    const paidOpen = dateOpen || counted.some((c) => isUnknown(c.paid));
    const span = `in ${rules.claims.years} years`;
    const limit = (name: string, actual: string, max: string, ok: boolean, unsure: boolean, says: string): Limit[] =>
      (ok && unsure ? [] : [{ name, actual: unsure ? `at least ${actual}` : actual, limit: max, ok, says: unsure ? `at least ${says}` : says }]);
    return [
      ...limit(`Claims ${span}`, String(counted.length), String(rules.claims.declineCount - 1), counted.length < rules.claims.declineCount, dateOpen, `${counted.length} ${counted.length === 1 ? "claim" : "claims"} ${span}`),
      ...limit(`Total paid ${span}`, usd(paid), usd(rules.claims.declinePaidOver), paid <= rules.claims.declinePaidOver, paidOpen, `${usd(paid)} paid ${span}`),
    ];
  };

  const industry = at(s.industry);
  const revenue = at(s.revenue);
  const inStates = `locations in ${rules.excludedStates.join(" or ")}`;
  return [
    simple("industry", `Not ${rules.excludedIndustries.slice(0, -1).join(", ")} or ${rules.excludedIndustries.at(-1)}`, x.industryOut, industry === null,
      [{ name: "Excluded industry", actual: x.industryOut ? industry! : "none", limit: "none", ok: !x.industryOut, says: x.industryOut ? `excluded industry (${industry})` : "no excluded industry" }]),
    onBuildings("state", `No ${inStates}`, s.buildings, "", count(`Locations in ${rules.excludedStates.join(" or ")}`, s.buildings, inStates)),
    onBuildings("roof", `Roofs no more than ${rules.maxRoofAge} years old`, big, `Every building is under ${money(rules.ignoreBuildingsUnder)}`, roofAge),
    onBuildings("sprinklers", `Sprinklers in warehouses over ${number(rules.warehouseArea)} sq ft`, warehouses,
      smaller ? `${smaller.name} is ${number(smaller.area)} sq ft` : "No warehouse in this file", count("Large warehouses without sprinklers", warehouses, "large warehouses without sprinklers")),
    onBuildings("rewiring", `Buildings from before ${rules.rewiringBefore} rewired`, old, oldest ? `Oldest building is from ${oldest}` : `No building from before ${rules.rewiringBefore}`,
      count(`Buildings from before ${rules.rewiringBefore} not rewired`, old, `buildings from before ${rules.rewiringBefore} not rewired`)),
    simple("revenue", `General liability: revenue up to ${money(rules.maxRevenue)}`, x.revenueOut, revenue === null,
      revenue === null ? [] : [{ name: "Annual revenue", actual: usd(revenue), limit: usd(rules.maxRevenue), ok: !x.revenueOut, says: `${usd(revenue)} annual revenue` }]),
    { ...simple("claims", `Under ${rules.claims.declineCount} claims and up to ${money(rules.claims.declinePaidOver)} paid in ${rules.claims.years} years`, declines.every(Boolean), declines.some(Boolean) && !declines.every(Boolean), []), limits: claimLimits() },
  ];
}

const names = (list: Building[]) => (list.length > 3 ? `${list.slice(0, 2).map((b) => b.name).join(", ")} and ${list.length - 2} more` : list.map((b) => b.name).join(", "));

/** Names the exact limits that failed, and the related ones that passed. */
function reasonFor(o: Outcome, checks: Check[], gaps: Gap[]): { reason: string; short: string } {
  const minor = gaps.filter((g) => g.result === "non_blocking").length;
  const tail = minor === 0 ? "" : minor === 1 ? " The one missing detail can't change that." : ` The ${minor} missing details can't change that.`;
  if (o.action === "quote") { const all = `Inside the appetite guide on every rule that applies.${tail}`; return { reason: all, short: all }; }
  const { failed, passed } = limitsBehind(checks);
  const lead = o.action === "refer" ? "Outside the appetite guide, which always means a referral." : `Over ${failed.length > 1 ? "both claims limits" : "a claims limit"}, which means decline.`;
  // A rule can fail for certain while its figures are still unread, so fall back to its name.
  const what = failed.length ? sayLimits(failed) : checks.filter((c) => c.status === "fired").map((c) => lowerFirst(c.label)).join("; ");
  return { short: `${lead}${tail}`, reason: `${lead} Failed: ${what}.${passed.length ? ` Related limits passed: ${sayLimits(passed)}.` : ""}${tail}` };
}

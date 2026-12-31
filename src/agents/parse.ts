import { isUnknown, type Maybe } from "@/engine/submission";

/* Turns printed text into values. Brokers write the same thing in many ways, and
   a value that is wrong but looks known would pass every later check. So when
   text could mean two things, these return null and somebody is asked. */

/** Text without spaces, table lines or capitals, for comparing. */
export const flat = (s: string) => s.toLowerCase().replace(/[\s|]+/g, "");

const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, thousands: 1e3, m: 1e6, mm: 1e6, mn: 1e6, mil: 1e6, million: 1e6, millions: 1e6, b: 1e9, bn: 1e9, billion: 1e9, billions: 1e9 };
const SCALE_WORD = "(?:k|thousands?|mm?|mn|mil|millions?|bn?|billions?)";
/** Letters that may touch a number without changing what it is worth. */
const HARMLESS = /^(sf|sq|sqft|ft|usd|st|nd|rd|th|s)$/;

type Amount = { value: number | null; dollars: boolean; area: boolean; scaled: boolean };
/** Every number in a text, with what it is worth. Null when it can't be told. */
export function amountsIn(text: string): Amount[] {
  return [...text.matchAll(/(\$\s?)?(\d[\d,.]*\d|\d)(\s?)([a-z]+)?/gi)].map(([, dollar, digits, gap, letters]) => {
    const word = letters?.toLowerCase() ?? "";
    const scale = Object.hasOwn(SCALE, word) ? SCALE[word] : null;
    const plain = /^\d+(\.\d+)?$/.test(digits) || /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(digits);
    const odd = !scale && word && !gap && !HARMLESS.test(word);
    return { value: plain && !odd ? Math.round(Number(digits.replace(/,/g, "")) * (scale ?? 1)) : null, dollars: Boolean(dollar), area: /^(sq|sf|sqft|square)$/.test(word), scaled: scale !== null };
  });
}

/** The one amount a text states. */
export function toNumber(raw: string): number | null {
  if (/^\s*-\s*\$?\s*\d|^\s*\(\s*\$?[\d,.]+\s*\)\s*$/.test(raw)) return null; // a negative amount, however it is written
  const all = amountsIn(raw);
  const [dollars, areas] = [all.filter((a) => a.dollars), all.filter((a) => a.area)];
  const values = new Set((dollars.length ? dollars : areas.length ? areas : all).map((a) => a.value));
  return values.size === 1 ? [...values][0] : null;
}

/** How many dollars one unit stands for, when a text says "$000" or "values in millions". */
export function unitOf(text: string): number {
  // "Thousands of customers" is not a unit, so the word needs money beside it.
  const people = String.raw`(?!\s+of\s+(?!(us\s+)?dollars))`;
  const thousands = new RegExp(String.raw`\$\s?0{3}s?\b|\(\s*\$?\s?0?0{3}'?s?\s*\)|\bin\s+(us\s*)?\$?\s?0{3}'?s?\b|\$\s?k\b|\(\s*k\s*\)|\bin\s+(us\s*)?\$?\s?thousands\b${people}|\b(values?|valued|amounts?|figures?|tiv|sov|dollars|usd)\b[^.]*\bthousands\b${people}`, "i");
  if (thousands.test(text)) return 1000;
  return /\(\s*\$\s?m(illions?)?\s*\)|\bin\s+\$?\s?millions\b(?!\s+of\s+(?!(us\s+)?dollars))/i.test(text) ? 1_000_000 : 1;
}
/** An amount from a table whose heading gives a unit. An amount that carries its own, such as "$4M", keeps it. */
export function inUnits(raw: string, unit: number): number | null {
  const n = toNumber(raw);
  return n === null ? null : amountsIn(raw).some((a) => a.scaled) ? n : n * unit;
}

/** One year. "Before 2010" and "2009 to 2012" are not one year. */
export function toYear(raw: string): number | null {
  if (/\b(before|after|pre|post|prior|since|between|older|newer|earlier|later)\b|[<>]/i.test(raw)) return null;
  const years = new Set(raw.match(/\b(1[89]\d\d|20\d\d)\b/g));
  return years.size === 1 ? Number([...years][0]) : null;
}

export function toDay(raw: string): string | null {
  const text = raw.trim();
  const iso = text.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  if (iso) return realDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slashed = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashed) {
    const [a, b, year] = slashed.slice(1).map(Number);
    return a > 12 ? realDay(year, b, a) : realDay(year, a, b); // month first, unless that can't be a month
  }
  if (!/\d{4}/.test(text)) return null; // a date without a year is not a date we can use
  const parsed = new Date(`${text.replace(/(\d)(st|nd|rd|th)\b/gi, "$1")} UTC`);
  // JavaScript turns February 30 into March 2, and "March 2027" into March 1.
  const said = text.match(/\d+/g)?.map(Number) ?? [];
  return Number.isNaN(parsed.getTime()) || !said.includes(parsed.getUTCDate()) ? null : parsed.toISOString().slice(0, 10);
}
function realDay(year: number, month: number, date: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, date));
  return d.getUTCMonth() === month - 1 && d.getUTCDate() === date ? d.toISOString().slice(0, 10) : null;
}

const UNSURE = /\b(n\/a|unknown|unsure|not (known|sure|certain|available|applicable|stated|provided|confirmed)|no (idea|data|info\w*|records?|answer)|none (provided|given|stated)|tbc|tbd|don'?t know|do not know|will (ask|check|confirm|find)|ask(ing)? the|maybe|might|possibly|probably|partial\w*|partly|except|only)\b|\?/i;
export function toYes(raw: string): boolean | null {
  const text = raw.trim();
  if (UNSURE.test(text)) return null;
  if (/^(y|yes|full|fully|true|sprinklered)\b/i.test(text)) return true;
  if (/^(n|no|none|not|false|nil|unsprinklered)\b/i.test(text)) return false;
  return null;
}
/** Whether someone's own words really say yes, or really say no. */
export function says(answer: string, yes: boolean): boolean {
  if (UNSURE.test(answer)) return false;
  const no = /\b(no|not|none|never|without|nor|un(sprinklered|wired))\b|n't\b/i.test(answer);
  return yes ? !no && /\b(y|yes|yep|yeah|full|fully|throughout|correct|confirmed|is|are|was|were|has|have|does|do|sprinklered|installed|fitted|rewired|updated|(19|20)\d\d)\b/i.test(answer) : no || /^n$/i.test(answer.trim());
}
/** A year in a rewiring column means it was done then, unless it is the year the building went up. */
export function toRewired(raw: string, built: Maybe<number>): boolean | null {
  if (/\boriginal\b/i.test(raw)) return false;
  const year = toYear(raw);
  return toYes(raw) ?? (year !== null && !(!isUnknown(built) && year <= built) ? true : null);
}

const STATES: Record<string, string> = Object.fromEntries(`AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,PR Puerto Rico,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming`
  .split(",").flatMap((s) => [[s.slice(0, 2).toLowerCase(), s.slice(0, 2)], [s.slice(3).toLowerCase(), s.slice(0, 2)]]));
/** "FL", "fl" and "Florida" are the same state. */
export function toState(raw: string): string | null {
  const name = raw.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
  return Object.hasOwn(STATES, name) ? STATES[name] : null;
}
/** The state at the end of an address, such as "Dayton, OH 45402". */
export function stateIn(address: string): string | null {
  const text = address.replace(/[\s,]+(usa|u\.s\.a\.?|us|united states)\s*$/i, "").trim();
  const place = text.replace(/[\s,]+\d{5}(-\d{4})?$/, "");
  const last = place.includes(",") ? place.slice(place.lastIndexOf(",") + 1) : "";
  return toState(last) ?? (place !== text || last ? toState(place.match(/\b([A-Z]{2})$/)?.[1] ?? "") : null);
}

/** Is this text really printed here? A part of a longer number is not, and neither is "$62" out of "$62 million". */
export function prints(text: string, raw: string): boolean {
  const want = flat(raw);
  if (!want) return false;
  let line = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) for (const c of flat(text[i])) { line += c; at.push(i); }
  for (let from = line.indexOf(want); from >= 0; from = line.indexOf(want, from + 1)) {
    const [start, end] = [at[from], at[from + want.length - 1] + 1];
    if (stands(text.slice(0, start), text.slice(start, end), text.slice(end))) return true;
  }
  return false;
}
const MORE = new RegExp(String.raw`^(\d|,\d|\.(?!0+(?!\d))\d|\s?${SCALE_WORD}\b)`, "i");
function stands(before: string, found: string, after: string) {
  if (/^\d/.test(found) && /\d[.,]?$/.test(before)) return false;
  if (/\d$/.test(found) && MORE.test(after)) return false;
  if (/\d[.,]?\s*\|[\s|]*\d/.test(found)) return false; // two cells that only look like one number together
  // "No" is not printed in "November".
  return !(/^[a-z]{1,4}$/i.test(found) && (/[a-z]$/i.test(before) || /^[a-z]/i.test(after)));
}
/** The words of a cell, keeping "62 million" together. */
export const wordsOf = (raw: string) => raw.replace(new RegExp(String.raw`(\d)\s+(?=${SCALE_WORD}\b)`, "gi"), "$1").split(/\s+/).filter((w) => flat(w));

/** An answer that is a plain value by itself, so no model is needed to understand it. */
export const isPlain = (raw: string) => /^\$?\d[\d,.]*\s*(k|m|mm|thousand|million|billion)?(\s*(sq\.?\s*ft\.?|sf|square feet))?$/i.test(raw.trim()) || /^(yes|no|y|n)[.!]?$/i.test(raw.trim()) || toDay(raw) !== null || toState(raw) !== null;

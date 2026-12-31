/* Working time at Tarnfield: Monday to Friday, 9 to 5 Eastern. Holidays are not
   taken out, which the page says. */

const ZONE = "America/New_York";
const OPEN = 9;
const CLOSE = 17;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const HOURS_PER_DAY = CLOSE - OPEN;

const parts = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
/** The clock on the wall in New York, as if it were UTC, so days are easy to count. */
function wall(at: Date) {
  const p = Object.fromEntries(parts.formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

export function workingHours(from: Date, to: Date): number {
  const a = wall(from);
  const b = wall(to);
  let total = 0;
  for (let day = Math.floor(a / DAY) * DAY; day < b; day += DAY) {
    const weekday = new Date(day).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    total += Math.max(0, Math.min(b, day + CLOSE * HOUR) - Math.max(a, day + OPEN * HOUR));
  }
  return total / HOUR;
}

/** The moment that was this many working hours before another one. */
export function workingHoursBefore(to: Date, hours: number): Date {
  const MINUTE = 60_000;
  let at = to.getTime();
  // Big steps first, always stopping just short, then one last minute.
  for (let step = 64 * 60 * MINUTE; step >= MINUTE; step /= 2) while (workingHours(new Date(at - step), to) < hours) at -= step;
  return new Date(hours > 0 ? at - MINUTE : at);
}

/** Working time in words, such as "2 h 51 min". */
export function workingTime(hours: number): string {
  const minutes = Math.round(hours * 60);
  if (!minutes) return "Under 1 min";
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}

/** The value a share of the list stays at or under. 0.5 is the median. */
export function percentile(values: number[], share: number): number | null {
  if (!values.length) return null;
  const sorted = values.toSorted((x, y) => x - y);
  const at = (sorted.length - 1) * share;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.ceil(at)] - sorted[low]) * (at - low);
}

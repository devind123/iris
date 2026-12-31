const ZONE = "America/New_York";

export function money(value: number) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  return `$${Math.round(value / 1000)}k`;
}

/** A calendar date with no time, such as a policy start date. */
export const day = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

/** The day it was at Tarnfield, as an ISO date. */
export const isoDay = (at: Date) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: ZONE }).format(at);

export const time = (at: Date) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: ZONE }).format(at);

/** Short, for lists: the hour if it is from today, otherwise the day. */
export const stamp = (at: Date, now = new Date()) =>
  new Intl.DateTimeFormat("en-US", isoDay(at) === isoDay(now) ? { hour: "numeric", minute: "2-digit", timeZone: ZONE } : { month: "short", day: "numeric", timeZone: ZONE }).format(at);

export const ACTION_LABEL = { quote: "Quote", decline: "Decline", refer: "Refer" } as const;

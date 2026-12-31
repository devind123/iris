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

export function elapsed(from: Date, now = new Date()) {
  const minutes = Math.max(0, Math.round((now.getTime() - from.getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"}`;
}

export const ACTION_LABEL = { quote: "Quote", decline: "Decline", refer: "Refer" } as const;

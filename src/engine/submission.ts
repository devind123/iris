/** A value we don't have for certain, and what the documents say about it. */
export type Unknown<V> = {
  unknown: "missing" | "uncertain" | "conflict";
  /** The only values it can be, such as two readings of a poor scan. */
  readings?: V[];
  /** Limits backed by evidence, such as "redone after the 2019 storm". Numbers only. */
  range?: { min?: number; max?: number };
  /** Where the readings or range come from. Required for either to be used. */
  evidence?: string;
};
export type Maybe<V> = V | Unknown<V>;

export const isUnknown = <V>(v: Maybe<V>): v is Unknown<V> => typeof v === "object" && v !== null && "unknown" in v;
export const MISSING: Unknown<never> = { unknown: "missing" };

export type Building = {
  id: string;
  /** What people call it, such as "Factory". */
  name: string;
  state: Maybe<string>;
  value: Maybe<number>;
  built: Maybe<number>;
  roofYear: Maybe<number>;
  area: Maybe<number>;
  warehouse: Maybe<boolean>;
  sprinklers: Maybe<boolean>;
  rewired: Maybe<boolean>;
};

export type Claim = { id: string; date: Maybe<string>; paid: Maybe<number>; /** What happened, as printed. No rule uses it. */ cause?: string };

/** The facts the rules look at. Dates are ISO days, money is US dollars. */
export type Submission = {
  received: string;
  startDate: Maybe<string>;
  insured: Maybe<string>;
  /** One of the excluded industries, or "accepted". */
  industry: Maybe<string>;
  buildings: Building[];
  claims: Maybe<Claim[]>;
  revenue: Maybe<number>;
  payroll: Maybe<number>;
};

type Known<T> = { [K in keyof T]: Exclude<T[K], { unknown: string }> };
export type KnownBuilding = Known<Building>;
export type KnownClaim = Known<Claim>;

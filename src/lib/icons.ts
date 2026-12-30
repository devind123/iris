import { Armchair, ArrowUpRight, Bot, Building2, CirclePause, Coffee, Database, Factory, FileSearch, FileText, Hotel, LayersPlus, Mail, Package, Printer, Scale, ShieldCheck, Shirt, Snowflake, Store, ThumbsUp, User, Warehouse, Wrench, X, type LucideIcon } from "lucide-react";
import type { Action } from "./types";

/** One icon for each outcome, used everywhere the outcome appears. */
export const OUTCOME_ICON: Record<Action, LucideIcon> = { quote: ThumbsUp, decline: X, refer: ArrowUpRight };
export const HOLD_ICON = CirclePause;

const BUSINESS: [RegExp, LucideIcon][] = [
  [/print|paper|packag/i, Printer], [/cold|refriger|frozen/i, Snowflake], [/coffee|cafe|restaurant/i, Coffee], [/hotel|inn\b|lodg/i, Hotel],
  [/furnitur/i, Armchair], [/textile|weav|cloth|carpet/i, Shirt], [/machin|tool|metal/i, Wrench], [/storage/i, Warehouse],
  [/distribut|wholesale|logistic/i, Package], [/shop|store|retail/i, Store], [/manufactur|factory|making/i, Factory],
];
/** A picture for the kind of business, to make rows easy to tell apart. */
export const businessIcon = (business: string | null): LucideIcon => BUSINESS.find(([match]) => match.test(business ?? ""))?.[1] ?? Building2;

const ACTORS: [RegExp, LucideIcon][] = [
  [/^case agent/i, Bot], [/^document reader/i, FileSearch], [/^rules and gap/i, Scale], [/^brief writer/i, FileText], [/^broker writer/i, Mail],
  [/^property records/i, Building2], [/^policy system/i, Database], [/^safety/i, ShieldCheck], [/^iris/i, LayersPlus],
];
/** Who did something: an agent, a system or a person. */
export const actorIcon = (actor: string): LucideIcon => ACTORS.find(([match]) => match.test(actor))?.[1] ?? User;

import { Check, CirclePause, UserRound, X, type LucideIcon } from "lucide-react";
import type { Action } from "./types";

/** One icon for each outcome, used everywhere the outcome appears. */
export const OUTCOME_ICON: Record<Action, LucideIcon> = { quote: Check, decline: X, refer: UserRound };
export const HOLD_ICON = CirclePause;

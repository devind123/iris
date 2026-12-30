"use client";

import { ArrowRight, Check, Folder } from "lucide-react";
import * as motion from "motion/react-client";
import { useId, useState, useTransition } from "react";
import { decide, switchRole } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { referTo } from "@/lib/authority";
import { ACTION_LABEL } from "@/lib/format";
import { OUTCOME_ICON } from "@/lib/icons";
import { PEOPLE } from "@/lib/people";
import type { Action, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";

const MOVE = { duration: 0.4, ease: [0.2, 0.7, 0.2, 1] as const };
const LOOK: Record<Action, { tile: string; hover: string; on: string; button: string; go: string }> = {
  quote: { tile: "bg-quote-tint text-quote", hover: "enabled:hover:shadow-[0_0_0_2px_var(--quote),0_10px_24px_#17633f26]", on: "bg-quote-tint shadow-[0_0_0_2px_var(--quote)]", button: "bg-quote hover:bg-[#125234]", go: "text-quote" },
  decline: { tile: "bg-decline-tint text-decline", hover: "enabled:hover:shadow-[0_0_0_2px_var(--decline),0_10px_24px_#7d2f2f26]", on: "bg-decline-tint shadow-[0_0_0_2px_var(--decline)]", button: "bg-decline hover:bg-[#672525]", go: "text-decline" },
  refer: { tile: "bg-refer-tint text-refer", hover: "enabled:hover:shadow-[0_0_0_2px_var(--refer),0_10px_24px_#1a5a9e26]", on: "bg-refer-tint shadow-[0_0_0_2px_var(--refer)]", button: "bg-refer hover:bg-[#134a84]", go: "text-refer" },
};

/* The three choices carry equal weight on purpose. The recommendation is stated
   above them, and the person picks without being nudged by a bigger button. */
export function DecisionPanel({ file, role }: { file: CaseFile; role: Role }) {
  const [picked, setPicked] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const field = useId();

  const decided = file.decision;
  const mine = file.status === "ready" && file.route === role;
  const next = referTo(file.route, file.data.tiv);
  const chosen = decided?.action ?? (mine ? picked : null);
  const options: { action: Action; hint: string }[] = [
    { action: "quote", hint: "Offer terms to the broker" },
    { action: "decline", hint: "Turn this business down" },
    ...(next || decided ? [{ action: "refer" as const, hint: next ? `Send it to ${PEOPLE[next].name}` : "Send it higher" }] : []),
  ];

  const submit = () => start(async () => {
    if (!picked) return;
    setError(null);
    const result = await decide({ id: file.id, action: picked, reason });
    if ("error" in result) setError(result.error);
    else { setPicked(null); setReason(""); }
  });

  return (
    <div>
      <h3 className="mb-3 text-sm font-medium">{decided ? `Decided by ${decided.by}, ${PEOPLE[decided.role].title.toLowerCase()}` : mine ? "Your decision" : `${PEOPLE[file.route].name}'s decision`}</h3>
      <div className={cn("grid gap-3", options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")} role="group" aria-label="Decision">
        {options.map(({ action, hint }) => {
          const on = chosen === action;
          const look = LOOK[action];
          const Icon = OUTCOME_ICON[action];
          return (
            <button
              key={action} type="button" disabled={!mine || pending} aria-pressed={on} onClick={() => { setPicked(on ? null : action); setError(null); }}
              className={cn(
                "group flex flex-col rounded-xl p-4 text-left transition-[box-shadow,transform,background-color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-navy enabled:cursor-pointer enabled:active:translate-y-px",
                on ? look.on : mine ? cn("bg-white shadow-[0_0_0_1px_#cfccc7,0_2px_4px_#043e7712] enabled:hover:-translate-y-0.5", look.hover) : "bg-muted shadow-[0_0_0_1px_var(--line)]",
              )}
            >
              <span className="flex w-full items-center gap-3">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-[10px]", on ? cn(look.button, "text-white") : mine ? look.tile : "bg-[#e9e7e3] text-soft")}><Icon className="size-5" strokeWidth={1.9} /></span>
                <span className="min-w-0"><span className={cn("block text-[17px] leading-tight font-medium tracking-[-0.015em]", !mine && !on && "text-soft")}>{ACTION_LABEL[action]}</span><span className="block text-[13px] text-soft">{hint}</span></span>
              </span>
              <span className="mt-4 flex h-8 w-full items-center">
                {on ? (
                  <motion.span layoutId={`file-${file.id}`} transition={MOVE} className={cn("flex h-8 max-w-full items-center gap-2 rounded-md px-2.5 text-[13px] font-medium text-white", look.button)}>
                    {decided ? <Check className="size-4 shrink-0" strokeWidth={2.25} /> : <Folder className="size-4 shrink-0" strokeWidth={1.9} />}<span className="truncate">{file.data.insured}</span>
                  </motion.span>
                ) : mine ? (
                  <span className={cn("flex items-center gap-1.5 text-sm font-medium", look.go)}>Choose<span className="sr-only"> {ACTION_LABEL[action].toLowerCase()}</span><ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" /></span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {decided ? <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-[15px]"><span className="text-soft">Reason: </span>{decided.reason}</p> : null}

      {mine && picked ? (
        <motion.form initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="mt-5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <label htmlFor={field} className="text-sm font-medium">Why?</label>
          <span className="ml-1.5 text-sm text-soft">This goes in the case record.</span>
          <Textarea id={field} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} maxLength={2000} rows={2} autoFocus className="mt-2 bg-white text-base" aria-invalid={error ? true : undefined} aria-describedby={error ? `${field}-error` : undefined} />
          {error ? <p id={`${field}-error`} role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
          <div className="mt-3 flex gap-2">
            <Button type="submit" className={cn("h-10 px-4", LOOK[picked].button)} disabled={pending}>{pending ? "Saving" : `${ACTION_LABEL[picked]} this file`}</Button>
            <Button type="button" variant="ghost" className="h-10 px-4" disabled={pending} onClick={() => { setPicked(null); setError(null); }}>Cancel</Button>
          </div>
        </motion.form>
      ) : null}

      {!mine && !decided ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted px-4 py-3 text-sm">
          <p className="text-soft">Only {PEOPLE[file.route].name}, {PEOPLE[file.route].title.toLowerCase()}, can decide this file.</p>
          <Button variant="outline" className="h-9" disabled={pending} onClick={() => start(() => switchRole(file.route))}>View as {PEOPLE[file.route].name}<ArrowRight /></Button>
        </div>
      ) : null}
    </div>
  );
}

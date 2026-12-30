"use client";

import { Check, FileText, Folder, UserRound, X } from "lucide-react";
import * as motion from "motion/react-client";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { decide, switchRole } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { referTo } from "@/lib/authority";
import { Tile } from "@/components/ui/tile";
import { businessLook } from "@/lib/business-icon";
import { ACTION_LABEL } from "@/lib/format";
import { OUTCOME_TILE } from "@/lib/icons";
import { PEOPLE } from "@/lib/people";
import type { Action, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile, NextFile } from "./case-view";

const MOVE = { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] as const };

/* The three choices look the same on purpose. The recommendation is stated
   above them, and the person picks without being nudged by a bigger button. */
export function DecisionPanel({ file, role, next: nextFile }: { file: CaseFile; role: Role; next: NextFile }) {
  const [picked, setPicked] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [referred, setReferred] = useState(false);
  const [pending, start] = useTransition();
  const field = useId();

  const decided = file.decision;
  const mine = file.status === "ready" && file.route === role;
  const next = referTo(file.route, file.data.tiv);
  const chosen = decided?.action ?? (mine ? picked : null);

  const options: { action: Action; icon: typeof X; hint: string }[] = [
    { action: "quote", icon: FileText, hint: "Offer terms" },
    { action: "decline", icon: X, hint: "Say no" },
    ...(next || decided ? [{ action: "refer" as const, icon: UserRound, hint: next ? `To ${PEOPLE[next].name}` : "Higher authority" }] : []),
  ];

  const chip = (
    <motion.span layoutId={`file-${file.id}`} transition={MOVE} className="flex w-fit max-w-full items-center gap-1.5 rounded-md bg-ink px-2.5 py-1.5 text-[13px] text-white">
      <Folder className="size-4 shrink-0" strokeWidth={1.75} /><span className="truncate">{file.data.insured}</span>
    </motion.span>
  );

  const submit = () => start(async () => {
    if (!picked) return;
    setError(null);
    const result = await decide({ id: file.id, action: picked, reason });
    if ("error" in result) setError(result.error);
    else { setReferred(picked === "refer"); setPicked(null); setReason(""); }
  });

  return (
    <div className="mt-6 rounded-xl bg-white p-5 shadow-lift">
      <div className="mb-4 flex h-9 items-center">{chosen ? <span className="text-sm text-soft">{decided ? `${decided.by}, ${PEOPLE[decided.role].title.toLowerCase()}` : "Moving this file to:"}</span> : chip}</div>
      <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Decision">
        {options.map(({ action, icon: Icon, hint }) => {
          const on = chosen === action;
          return (
            <button
              key={action} type="button" disabled={!mine || pending} aria-pressed={on} onClick={() => { setPicked(on ? null : action); setError(null); }}
              className={cn(
                "group flex flex-col rounded-lg p-4 text-left transition-[box-shadow,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand enabled:cursor-pointer ",
                on ? "bg-brand-tint shadow-[0_0_0_1.5px_var(--brand)]" : mine ? "bg-white shadow-[0_0_0_1px_var(--input),0_1px_2px_#1f202212] hover:shadow-[0_0_0_1.5px_var(--ink),0_6px_16px_#1f202214]" : "bg-paper opacity-60 shadow-[0_0_0_1px_var(--line)]",
              )}
            >
              <span className="flex w-full items-center gap-2 text-[16px] leading-6 font-medium tracking-[-0.01em]">
                <Tile icon={Icon} hue={OUTCOME_TILE[action].hue} className="mr-1 size-9" />
                <span className="min-w-0"><span className="block">{ACTION_LABEL[action]}</span><span className="block text-sm font-normal tracking-normal text-soft">{hint}</span></span>
                {mine || on ? <span className={cn("ml-auto grid size-[18px] shrink-0 self-start place-items-center rounded-full transition-colors", on ? "bg-brand text-white" : "shadow-[inset_0_0_0_1.5px_var(--input)] group-hover:shadow-[inset_0_0_0_1.5px_var(--ink)]")} aria-hidden="true">{on ? <Check className="size-3" strokeWidth={3} /> : null}</span> : null}
              </span>
              {on ? <span className="mt-auto w-full pt-3">{chip}</span> : null}
            </button>
          );
        })}
      </div>

      {decided ? <p className="mt-4 border-t pt-4"><span className="text-soft">Reason: </span>{decided.reason}</p> : null}

      {mine && picked ? (
        <form className="mt-5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <label htmlFor={field} className="text-sm">Why? <span className="text-soft">This goes in the case record.</span></label>
          <Textarea id={field} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} maxLength={2000} rows={2} autoFocus className="mt-1.5 bg-white text-base" aria-invalid={error ? true : undefined} aria-describedby={error ? `${field}-error` : undefined} />
          {error ? <p id={`${field}-error`} role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
          <div className="mt-3 flex gap-2">
            <Button type="submit" size="lg" className="px-4" disabled={pending}>{pending ? "Saving" : `${ACTION_LABEL[picked]} this file`}</Button>
            <Button type="button" size="lg" variant="ghost" disabled={pending} onClick={() => { setPicked(null); setError(null); }}>Cancel</Button>
          </div>
        </form>
      ) : null}

      {(decided || referred) && !mine && role !== "compliance" ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {nextFile ? (
            <>
              <span className="flex min-w-0 items-center gap-3"><Tile {...businessLook(nextFile.business)} className="size-9" /><span className="min-w-0"><span className="block text-[13px] leading-5 text-soft">Next for you</span><span className="block truncate leading-5 font-medium">{nextFile.insured}</span></span></span>
              <Link href={`/cases/${nextFile.id}`} prefetch={false} className={buttonVariants({ size: "lg", className: "px-4" })}>Open next file</Link>
            </>
          ) : (
            <><p className="text-soft">Nothing else is waiting for you.</p><Link href="/work" className={buttonVariants({ variant: "outline", size: "lg", className: "px-4" })}>Back to My work</Link></>
          )}
        </div>
      ) : null}

      {!mine && !decided ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
          <p className="text-soft">This decision belongs to {PEOPLE[file.route].name}, {PEOPLE[file.route].title.toLowerCase()}.</p>
          <Button variant="outline" disabled={pending} onClick={() => start(() => switchRole(file.route))}>View as {PEOPLE[file.route].name}</Button>
        </div>
      ) : null}
    </div>
  );
}

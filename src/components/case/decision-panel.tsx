"use client";

import { ArrowUp, FileText, Folder, X } from "lucide-react";
import * as motion from "motion/react-client";
import { useId, useState, useTransition } from "react";
import { decide, switchRole } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { referTo } from "@/lib/authority";
import { ACTION_LABEL } from "@/lib/format";
import { PEOPLE } from "@/lib/people";
import type { Action, Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";

const MOVE = { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] as const };

/* The three choices look the same on purpose. The recommendation is stated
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

  const options: { action: Action; icon: typeof X; hint: string }[] = [
    { action: "quote", icon: FileText, hint: "Offer terms" },
    { action: "decline", icon: X, hint: "Say no" },
    ...(next || decided ? [{ action: "refer" as const, icon: ArrowUp, hint: next ? `To ${PEOPLE[next].name}` : "Higher authority" }] : []),
  ];

  const chip = (
    <motion.span layoutId={`file-${file.id}`} transition={MOVE} className="flex w-fit max-w-full items-center gap-1.5 rounded-md bg-navy px-2.5 py-1.5 text-[13px] text-white">
      <Folder className="size-4 shrink-0" strokeWidth={1.75} /><span className="truncate">{file.data.insured}</span>
    </motion.span>
  );

  const submit = () => start(async () => {
    if (!picked) return;
    setError(null);
    const result = await decide({ id: file.id, action: picked, reason });
    if ("error" in result) setError(result.error);
    else { setPicked(null); setReason(""); }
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
                "flex flex-col sm:min-h-[132px] items-start rounded-lg border p-4 text-left transition-colors duration-200 enabled:hover:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy",
                on ? "border-navy bg-sky/60" : "bg-paper", !mine && !on && "opacity-55",
              )}
            >
              <span className="flex items-center gap-2 text-[17px] tracking-[-0.015em]"><Icon className="size-4 text-navy" strokeWidth={1.75} />{ACTION_LABEL[action]}</span>
              <span className="text-sm text-soft">{hint}</span>
              {on ? <span className="-mx-1.5 mt-auto w-[calc(100%+12px)] pt-3">{chip}</span> : null}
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

      {!mine && !decided ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
          <p className="text-soft">This decision belongs to {PEOPLE[file.route].name}, {PEOPLE[file.route].title.toLowerCase()}.</p>
          <Button variant="outline" disabled={pending} onClick={() => start(() => switchRole(file.route))}>View as {PEOPLE[file.route].name}</Button>
        </div>
      ) : null}
    </div>
  );
}

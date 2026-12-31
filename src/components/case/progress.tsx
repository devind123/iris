"use client";

import { Check } from "lucide-react";
import * as motion from "motion/react-client";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";

/** Where the file is. Amber marks a step that waits for one of our people. */
export function Progress({ file }: { file: CaseFile }) {
  const { status } = file;
  const at = status === "decided" ? 4 : status === "ready" ? 3 : status === "working" || status === "failed" ? (file.data.submission ? 2 : 1) : 2;
  const busy = status === "working";
  const person = status !== "waiting_broker" && !busy;
  const steps = ["Received", at === 1 ? "Reading" : "Read", status === "waiting_broker" ? "Waiting for broker" : status === "blocked" ? (file.data.tasks.length ? "To check" : "Missing detail") : busy ? "Checking" : "Ready to decide", "Decision"];
  return (
    <ol className="my-7 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-label="Progress">
      {steps.map((name, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li key={i} aria-current={now ? "step" : undefined} className={cn("flex items-center gap-2 transition-colors duration-300", !done && !now && "text-soft")}>
            {i > 0 ? <span className="relative mr-1 h-px w-5 bg-input" aria-hidden="true"><span className={cn("absolute inset-0 origin-left bg-[#10a672] transition-transform duration-500 ease-(--ease-iris)", i <= at ? "scale-x-100" : "scale-x-0")} /></span> : null}
            <span aria-hidden="true" className="relative grid size-4 place-items-center">
              {now && person ? <span className="iris-ping absolute inset-0 rounded-full bg-person" /> : null}
              {now && busy ? <span className="thinking" /> : (
                <motion.span key={done ? "done" : now ? "now" : "next"} initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 480, damping: 20, delay: i * 0.06 }}
                  className={cn("relative grid size-4 place-items-center rounded-full", done ? "bg-[#10a672] text-white" : now && person ? "bg-person" : "border border-input")}>
                  {done ? <Check className="size-2.5" strokeWidth={3} /> : now && person ? <span className="size-1.5 rounded-full bg-white" /> : null}
                </motion.span>
              )}
            </span>
            {name}
          </li>
        );
      })}
    </ol>
  );
}

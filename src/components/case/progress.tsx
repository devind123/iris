import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";

/** Where the file is. Amber marks a step that waits for one of our people. */
export function Progress({ file }: { file: CaseFile }) {
  const { status } = file;
  const at = status === "decided" ? 4 : status === "ready" ? 3 : status === "working" || status === "failed" ? (file.data.submission ? 2 : 1) : 2;
  const person = status !== "waiting_broker" && status !== "working";
  const steps = ["Received", at === 1 ? "Reading" : "Read", status === "waiting_broker" ? "Waiting for broker" : status === "blocked" ? (file.data.tasks.length ? "To check" : "Missing detail") : status === "working" ? "Checking" : "Ready to decide", "Decision"];
  return (
    <ol className="my-7 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-label="Progress">
      {steps.map((name, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li key={i} aria-current={now ? "step" : undefined} className={cn("flex items-center gap-2", !done && !now && "text-soft")}>
            {i > 0 ? <span className="mr-1 h-px w-5 bg-input" aria-hidden="true" /> : null}
            <span aria-hidden="true" className={cn("grid size-4 place-items-center rounded-full", done ? "bg-[#10a672] text-white" : now && person ? "bg-person" : "border border-input")}>
              {done ? <Check className="size-2.5" strokeWidth={3} /> : now && person ? <span className="size-1.5 rounded-full bg-white" /> : null}
            </span>
            {name}
          </li>
        );
      })}
    </ol>
  );
}

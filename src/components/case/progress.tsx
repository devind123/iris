import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";

/** Where the file is. Orange marks a step that waits for one of our people. */
export function Progress({ file }: { file: CaseFile }) {
  const { status } = file;
  const at = status === "decided" ? 4 : status === "ready" ? 3 : status === "working" || status === "failed" ? (file.data.submission ? 2 : 1) : 2;
  const person = status !== "waiting_broker" && status !== "working";
  const steps = ["Received", at === 1 ? "Reading" : "Read", status === "waiting_broker" ? "Waiting for broker" : status === "blocked" ? (file.data.tasks.length ? "To check" : "Missing detail") : status === "working" ? "Checking" : "Complete enough", "Decision"];
  return (
    <ol className="mt-6 mb-5 grid grid-cols-4 gap-1.5" aria-label="Progress">
      {steps.map((name, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li key={i} aria-current={now ? "step" : undefined}>
            <span className={cn("block h-1.5 rounded-full", done ? "bg-navy" : now ? (person ? "bg-person" : "bg-[#8fc1f2]") : "bg-[#e4e6ea]")} aria-hidden="true" />
            <span className={cn("mt-2 flex items-center gap-1.5 text-[13px]", now ? "font-medium" : "text-soft", now && person && "text-person-ink")}>
              {done ? <Check className="size-3.5 text-navy" strokeWidth={2.5} aria-hidden="true" /> : null}<span className="truncate">{name}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

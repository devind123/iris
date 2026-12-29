import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CaseFile } from "./case-view";

/** Where the file is. Orange marks a step that waits for one of our people. */
export function Progress({ file }: { file: CaseFile }) {
  const { status, data } = file;
  const at = status === "decided" ? 4 : status === "ready" ? 3 : 2;
  const steps = ["Received", "Read", status === "waiting_broker" ? "Waiting for broker" : data.draft?.blocking ? "Missing detail" : "Complete enough", "Decision"];
  return (
    <ol className="my-7 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-label="Progress">
      {steps.map((name, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li key={i} aria-current={now ? "step" : undefined} className={cn("flex items-center gap-2", !done && !now && "text-soft")}>
            {i > 0 ? <span className="mr-1 h-px w-5 bg-input" aria-hidden="true" /> : null}
            <span aria-hidden="true" className={cn("grid size-4 place-items-center rounded-full", done ? "bg-navy text-white" : now && status !== "waiting_broker" ? "bg-person" : "border border-input")}>
              {done ? <Check className="size-2.5" strokeWidth={3} /> : now && status !== "waiting_broker" ? <span className="size-1.5 rounded-full bg-white" /> : null}
            </span>
            {name}
          </li>
        );
      })}
    </ol>
  );
}

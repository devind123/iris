import type { RunInfo } from "@/lib/types";

/** Says whether this case is a saved run or was read just now. Both used the real agents. */
export function RunTag({ run }: { run: RunInfo }) {
  return (
    <span className="label rounded-sm border px-1.5 py-0.5" title={run.mode === "recorded" ? "A real run of the agents, saved earlier so you don't have to wait" : `Read just now by the agents: ${run.calls} AI calls in ${run.seconds} seconds`}>
      {run.mode === "recorded" ? "Recorded run" : "Live run"}
    </span>
  );
}

import { History, Radio } from "lucide-react";
import { Tag } from "@/components/ui/tag";
import type { RunInfo } from "@/lib/types";

/** Says whether this case is a saved run or was read just now. Both used the real agents. */
export function RunTag({ run }: { run: RunInfo }) {
  return run.mode === "recorded"
    ? <Tag icon={History} title="A real run of the agents, saved earlier so you don't have to wait">Recorded run</Tag>
    : <Tag tone="quote" icon={Radio} title={`Read just now by the agents: ${run.calls} AI calls in ${run.seconds} seconds`}>Live run</Tag>;
}

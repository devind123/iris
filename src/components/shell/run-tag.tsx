import { History } from "lucide-react";
import { Tag } from "@/components/ui/tag";
import type { RunInfo } from "@/lib/types";

/** Says whether this case is a saved run or was read just now. Both used the real agents. */
export function RunTag({ run }: { run: RunInfo }) {
  if (run.mode === "recorded") return <Tag icon={History} title="A real run of the agents, saved earlier so you don't have to wait">Recorded run</Tag>;
  return (
    <Tag tone="quote" title={`Read just now by the agents: ${run.calls} AI calls in ${run.seconds} seconds`}>
      <span className="relative flex size-2" aria-hidden="true"><span className="absolute inset-0 animate-ping rounded-full bg-quote/50 [animation-iteration-count:3]" /><span className="size-2 rounded-full bg-quote" /></span>Live run
    </Tag>
  );
}

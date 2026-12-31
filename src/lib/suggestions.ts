import { isUnknown } from "@/engine/submission";
import type { Case } from "./types";

/** Questions worth asking about a file as it stands: why, a picture, and a test. */
export function suggestions({ status, data }: Pick<Case, "status" | "data">): string[] {
  const rec = data.assessment?.recommendation?.action;
  const s = data.submission;
  const claims = s && !isUnknown(s.claims) ? s.claims.length : 0;
  const old = Number((data.startDate ?? s?.received ?? "2027").slice(0, 4)) - 25;
  return [
    status === "decided" ? "Who decided this, and why?" : rec ? `Why does Iris recommend ${rec === "refer" ? "referring" : rec === "decline" ? "declining" : "quoting"}?` : "What is holding this file?",
    claims > 1 ? "Chart the claims paid by cause" : "Show the locations in a table",
    `What if the main roof were from ${old}?`,
  ];
}

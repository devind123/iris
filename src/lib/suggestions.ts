import type { Case } from "./types";

/** Questions worth asking about a file as it stands. */
export function suggestions({ status, data }: Pick<Case, "status" | "data">): string[] {
  const rec = data.assessment?.recommendation?.action;
  const list = [
    status === "decided" ? "Who decided this, and why?" : rec ? `Why does Iris recommend ${rec === "refer" ? "referring" : rec === "decline" ? "declining" : "quoting"}?` : "What is holding this file?",
    data.notices.length ? "Where do the documents disagree?" : "What is still missing from this file?",
    "What claims have they had?",
  ];
  return list;
}

import type { CaseData, SourceRef } from "./types";

/** Every place a source points at: usually one, several when a fact comes from several rows. */
export const keysOf = (ref: SourceRef) => [ref.key, ...(ref.also ?? [])];

export const sameRef = (a: SourceRef | null, b: SourceRef | null) =>
  a !== null && b !== null && a.doc === b.doc && keysOf(a).join("|") === keysOf(b).join("|");

/** Joins sources into one for each document, keeping every row. */
export function joinRefs(refs: (SourceRef | null | undefined)[]): SourceRef[] {
  const byDoc = new Map<string, SourceRef[]>();
  for (const ref of refs) if (ref) byDoc.set(ref.doc, [...(byDoc.get(ref.doc) ?? []), ref]);
  return [...byDoc.values()].map((list) => {
    const [key, ...also] = [...new Set(list.flatMap(keysOf))];
    if (!also.length) return list[0];
    return { doc: list[0].doc, key, also, where: `${list[0].where.replace(/, (row|page) \d+$|, total$/, "")}, ${also.length + 1} places` };
  });
}

/** Everything the brief points at, as one source for each document. */
export function highlightsOf({ facts, notices, insight, tasks, assessment, sources }: CaseData): Map<string, SourceRef> {
  const used = [
    ...facts.map((f) => f.source), ...notices.flatMap((n) => n.sources), ...(insight?.sources ?? []),
    ...tasks.map((t) => t.source), ...(assessment?.gaps ?? []).map((g) => sources[g.id]),
  ].filter((ref) => ref?.key);
  return new Map(joinRefs(used).map((ref) => [ref.doc, ref]));
}

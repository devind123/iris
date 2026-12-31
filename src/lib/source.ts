import type { SourceRef } from "./types";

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

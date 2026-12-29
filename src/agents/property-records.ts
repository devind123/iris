import records from "../../samples/files/property-records.json";

/** A stand-in for a property records service. Matches on street and town. */
export function findProperty(address: string): { built: number; source: string } | null {
  const clean = (s: string) => s.toLowerCase().replace(/\b\d{5}\b/, "").replace(/[^a-z0-9]+/g, " ").trim();
  const wanted = clean(address);
  const hit = wanted ? records.find((r) => clean(r.address) === wanted) : undefined;
  return hit ? { built: hit.built, source: hit.source } : null;
}

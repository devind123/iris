import { expect, it } from "vitest";
import { simulatedMonth, SIMULATED } from "@/lib/simulated-month";
import { percentile, workingHours, workingHoursBefore, workingTime } from "@/lib/working-time";

const et = (s: string) => new Date(`${s}-05:00`); // winter time in New York
it.each([
  ["inside one day", "2026-12-29T10:00", "2026-12-29T12:30", 2.5],
  ["overnight", "2026-12-29T16:00", "2026-12-30T10:00", 2],
  ["over a weekend", "2027-01-08T16:00", "2027-01-11T10:00", 2],
  ["arrives at night", "2026-12-29T23:00", "2026-12-30T09:30", 0.5],
  ["all on a Sunday", "2027-01-10T10:00", "2027-01-10T15:00", 0],
  ["three full days", "2026-12-28T09:00", "2026-12-30T17:00", 24],
])("%s", (_, from, to, want) => expect(workingHours(et(from), et(to))).toBeCloseTo(want));
it("finds the median and the 90th percentile", () => {
  expect(percentile([5, 1, 3], 0.5)).toBe(3);
  expect(percentile([0, 10], 0.9)).toBe(9);
  expect(percentile([], 0.5)).toBeNull();
});
it("simulates the same sensible month every time", () => {
  const month = simulatedMonth();
  expect(month).toEqual(simulatedMonth());
  expect(month).toHaveLength(SIMULATED.count);
  for (const m of month) {
    const steps = [m.arrived, m.prepared, m.requested, m.replied, m.decided].filter((x): x is Date => x !== null).map(Number);
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
  }
});
it.each(["2026-12-29T14:00", "2026-12-30T09:05", "2026-12-30T23:00", "2027-01-10T12:00"])("steps back by working hours from %s", (to) => {
  for (const hours of [0.2, 2.85, 9]) {
    const from = workingHoursBefore(et(to), hours);
    expect(from < et(to)).toBe(true);
    expect(Math.abs(workingHours(from, et(to)) - hours)).toBeLessThan(0.02);
  }
});
it("says working time in words", () => expect([0.5, 1, 2.85].map(workingTime)).toEqual(["30 min", "1 h", "2 h 51 min"]));

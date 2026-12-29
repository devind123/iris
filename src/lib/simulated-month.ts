import { workingHours } from "./working-time";

/* A made-up month, so the time view can show what it would tell Tarnfield once
   real submissions run through Iris. The delays below are guesses, not results.
   The sums on the page are the same ones real data would go through. */

export type Timeline = { complete: boolean; arrived: Date; prepared: Date; requested: Date | null; replied: Date | null; decided: Date };
export const SIMULATED = { count: 240, missing: 0.4, from: Date.UTC(2026, 10, 2), days: 28 };

const MINUTE = 60_000;
/** Moves forward by working hours, so nobody in the simulation works at night. */
function later(from: Date, hours: number): Date {
  // Jump in big steps while there is room, then finish exactly.
  let at = from.getTime();
  let left = hours;
  for (let step = 8 * 60 * MINUTE; step >= MINUTE; step /= 2) {
    while (true) {
      const worked = workingHours(new Date(at), new Date(at + step));
      if (worked > left) break;
      at += step;
      left -= worked;
      if (left < 0.01) return new Date(at);
    }
  }
  return new Date(at);
}

let month: Timeline[] | null = null;
export const simulatedMonth = () => (month ??= simulate());

function simulate(): Timeline[] {
  let seed = 4021;
  const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
  /** Mostly near the usual value, sometimes much longer, like real queues. */
  const wait = (usual: number) => usual * Math.exp((random() + random() + random() - 1.5) * 1.3);
  return Array.from({ length: SIMULATED.count }, () => {
    const day = SIMULATED.from + Math.floor(random() * SIMULATED.days) * 24 * 60 * MINUTE;
    const arrived = later(new Date(day + (14 + random() * 8) * 60 * MINUTE), 0.02);
    const complete = random() >= SIMULATED.missing;
    const prepared = new Date(arrived.getTime() + (0.4 + random() * 1.2) * MINUTE);
    const requested = complete ? null : later(prepared, wait(0.6));
    const replied = requested && later(requested, wait(7));
    return { complete, arrived, prepared, requested, replied, decided: later(replied ?? prepared, wait(3)) };
  });
}

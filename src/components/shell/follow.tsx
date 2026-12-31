"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY = 1000;
/** A page left open refreshes now and then anyway, so a run that died is noticed. */
const ANYWAY = 20_000;

/** Keeps the page up to date while the agents or a broker are at work. */
export function Follow({ on, id }: { on: boolean; id?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!on) return;
    let last: string | null = null;
    let refreshed = Date.now();
    let busy = false;
    const timer = setInterval(async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const { stamp } = await (await fetch(`/api/stamp${id ? `?case=${encodeURIComponent(id)}` : ""}`)).json();
        if ((last !== null && stamp !== last) || last === null || Date.now() - refreshed > ANYWAY) {
          refreshed = Date.now();
          router.refresh();
        }
        last = stamp;
      } catch {
        // Offline for a moment. The next try will catch up.
      } finally {
        busy = false;
      }
    }, EVERY);
    return () => clearInterval(timer);
  }, [on, id, router]);
  return null;
}

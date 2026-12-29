"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Keeps the page up to date while the agents are working. */
export function Follow({ on }: { on: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, 1500);
    return () => clearInterval(timer);
  }, [on, router]);
  return null;
}

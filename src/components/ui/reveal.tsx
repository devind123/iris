"use client";

import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** Holds the bars of a chart until it scrolls into view, or a few seconds pass. The numbers are always there. */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.25 });
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return <div ref={box} data-reveal={seen || late ? "go" : "wait"} className={className}>{children}</div>;
}

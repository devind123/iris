"use client";

import * as motion from "motion/react-client";
import { cn } from "@/lib/utils";

/** The mark behind whichever item is selected. It slides from the old one to the new one. */
export function Slide({ id, className }: { id: string; className?: string }) {
  return <motion.span layoutId={id} initial={false} transition={{ type: "spring", stiffness: 480, damping: 40 }} aria-hidden="true" className={cn("absolute inset-0 -z-10", className)} />;
}

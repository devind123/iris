import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* Colour lives in small tiles on a neutral page. Each has a pale fill and a deep
   icon of the same hue. */
export const HUES = {
  neutral: "bg-[#eceae6] text-[#5c5852]",
  indigo: "bg-[#e4e7fd] text-[#4338ca]",
  violet: "bg-[#ebe4ff] text-[#6d28d9]",
  cyan: "bg-[#cefbfe] text-[#0e7490]",
  lime: "bg-[#e6fcc5] text-[#4d7c0f]",
  yellow: "bg-[#fef0b8] text-[#a16207]",
  orange: "bg-[#ffe8cf] text-[#c2410c]",
  emerald: "bg-[#d1fae5] text-[#047857]",
  blue: "bg-[#dbeafe] text-[#1d4ed8]",
  red: "bg-[#fee2e2] text-[#b91c1c]",
} as const;
export type Hue = keyof typeof HUES;

export function Tile({ icon: Icon, hue, className }: { icon: LucideIcon; hue: Hue; className?: string }) {
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg transition-transform duration-200 ease-(--ease-iris) group-hover:scale-[1.06] [&>svg]:size-[18px]", HUES[hue], className)} aria-hidden="true">
      <Icon strokeWidth={1.9} />
    </span>
  );
}

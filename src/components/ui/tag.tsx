import type { LucideIcon } from "lucide-react";
import { Badge } from "./badge";
import { cn } from "@/lib/utils";

/* A soft tint for each outcome. Orange is kept for the one thing that should
   catch the eye: a person is needed. */
export const TONES = {
  quote: "bg-quote-tint text-quote",
  refer: "bg-refer-tint text-refer",
  decline: "bg-decline-tint text-decline",
  person: "bg-person-tint text-person-ink",
  plain: "bg-secondary text-[#57534e]",
} as const;
export type Tone = keyof typeof TONES;

/** A short status with an icon, so colour is never the only signal. */
export function Tag({ tone = "plain", icon: Icon, children, className, title }: { tone?: Tone; icon?: LucideIcon; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <Badge title={title} className={cn("h-[22px] gap-1 rounded-md px-1.5 text-[13px] leading-none font-medium [&>svg]:size-3.5!", TONES[tone], className)}>
      {Icon ? <Icon strokeWidth={2.25} aria-hidden="true" /> : null}{children}
    </Badge>
  );
}

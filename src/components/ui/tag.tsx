import type { LucideIcon } from "lucide-react";
import { Badge } from "./badge";
import { cn } from "@/lib/utils";

/* Badges stay neutral. Only the icon carries the colour of the outcome, except
   when a person is needed, which is the one thing that should catch the eye. */
export const TONES = {
  quote: "bg-secondary text-ink [&>svg]:text-quote",
  refer: "bg-secondary text-ink [&>svg]:text-refer",
  decline: "bg-secondary text-ink [&>svg]:text-decline",
  person: "bg-person-tint text-person-ink",
  plain: "bg-secondary text-[#57534e]",
} as const;
export type Tone = keyof typeof TONES;

/** A short status with an icon, so colour is never the only signal. */
export function Tag({ tone = "plain", icon: Icon, children, className, title }: { tone?: Tone; icon?: LucideIcon; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <Badge title={title} className={cn("h-6 gap-1.5 rounded-full px-2.5 text-[13px] leading-none font-normal [&>svg]:size-3.5!", TONES[tone], className)}>
      {Icon ? <Icon strokeWidth={2.25} aria-hidden="true" /> : null}{children}
    </Badge>
  );
}

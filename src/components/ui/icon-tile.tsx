import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONE = {
  sky: "bg-[linear-gradient(150deg,#eef6fe,#c6def6)] text-navy shadow-[inset_0_0_0_1px_#043e7714]",
  quote: "bg-quote text-white", refer: "bg-refer text-white", decline: "bg-decline text-white", person: "bg-person text-white", plain: "bg-secondary text-soft",
} as const;
const SIZE = { sm: "size-8 rounded-lg [&>svg]:size-4", md: "size-10 rounded-[10px] [&>svg]:size-5", lg: "size-14 rounded-2xl [&>svg]:size-7" } as const;

export function IconTile({ icon: Icon, tone = "sky", size = "md", className }: { icon: LucideIcon; tone?: keyof typeof TONE; size?: keyof typeof SIZE; className?: string }) {
  return <span className={cn("grid shrink-0 place-items-center", TONE[tone], SIZE[size], className)} aria-hidden="true"><Icon strokeWidth={1.75} /></span>;
}

import { UserRound, UserRoundX } from "lucide-react";
import { cn } from "@/lib/utils";

/** Who a file is assigned to. Amber when it is nobody yet. */
export function Assignee({ name, note, className }: { name: string | null; note?: string; className?: string }) {
  const Icon = name ? UserRound : UserRoundX;
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", !name && "font-medium text-person-ink", className)}>
      <Icon className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" /><span className="truncate"><span className="sr-only">Assigned to </span>{name ?? "Unassigned"}{note ? `, ${note}` : ""}</span>
    </span>
  );
}

export function Initials({ name, className }: { name: string; className?: string }) {
  return <span className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-[#ebe4ff] text-sm font-medium text-[#6d28d9]", className)} aria-hidden="true">{name.split(" ").slice(0, 2).map((w) => w[0]).join("")}</span>;
}

"use client";

import { Popover } from "@base-ui/react/popover";
import { Tooltip } from "@base-ui/react/tooltip";
import { Info } from "lucide-react";

/** A chart mark that says its value on hover or focus. The value is always on the page as well. */
export function Mark({ says, className, style }: { says: string; className?: string; style?: React.CSSProperties }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger delay={60} render={<span tabIndex={0} role="img" aria-label={says} />} className={className} style={style} />
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={8} collisionPadding={12} className="z-50">
          <Tooltip.Popup className="rounded-md bg-ink px-2.5 py-1.5 text-[13px] leading-5 text-white tabular-nums transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0">{says}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** How a number is worked out, kept behind an icon. Opens on hover, tap or Enter. */
export function About({ about, children }: { about: string; children: React.ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger openOnHover delay={120} aria-label={`About ${about}`} className="relative inline-grid size-5 align-[-4px] shrink-0 cursor-pointer place-items-center rounded-full text-[#8a857d] transition-colors after:absolute after:-inset-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand">
        <Info className="size-3.5" strokeWidth={2} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} collisionPadding={16} className="z-50">
          <Popover.Popup className="w-[272px] rounded-lg bg-white px-3.5 py-3 text-[13px] leading-5 text-pretty shadow-[0_0_0_1px_var(--line),0_12px_32px_#22211f1f] outline-none transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0">{children}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

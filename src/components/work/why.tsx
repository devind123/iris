"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, Info, LoaderCircle, X } from "lucide-react";
import { Tag, type Tone } from "@/components/ui/tag";
import { HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import type { Limit } from "@/lib/limits";
import type { Row } from "@/lib/work";

type Props = Pick<Row, "outcome" | "label" | "short" | "reason"> & { tone: Tone; limits: { failed: Limit[]; passed: Limit[] } };

/** The recommendation and a few words on why. Hover, tap or Enter shows the full reason. */
export function Why({ outcome, label, tone, short, reason, limits }: Props) {
  const rows = [...limits.failed, ...limits.passed];
  return (
    <Popover.Root>
      <Popover.Trigger openOnHover delay={120} closeDelay={80} aria-label={`${label}. ${reason}`}
        className="group/why relative z-10 col-span-2 flex cursor-pointer text-left min-w-0 flex-col items-start justify-self-start rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand xl:col-span-1 xl:max-w-full">
        <span className="flex items-center gap-1.5">
          <Tag tone={tone} icon={outcome === "hold" ? HOLD_ICON : outcome === "reading" ? LoaderCircle : OUTCOME_ICON[outcome]}>{label}</Tag>
          <Info className="size-[15px] text-[#8a857d] transition-colors group-hover/why:text-ink group-data-popup-open/why:text-ink" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="mt-1 block max-w-full truncate text-[13px] leading-5 text-soft tabular-nums">{short}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" collisionPadding={16} className="z-50">
          <Popover.Popup className="w-[340px] max-w-[calc(100vw-32px)] origin-(--transform-origin) overflow-hidden rounded-xl bg-white text-[13px] leading-5 outline-none shadow-[0_0_0_1px_var(--line),0_12px_32px_#22211f1f] transition-[opacity,scale] duration-150 data-ending-style:scale-[.98] data-ending-style:opacity-0 data-starting-style:scale-[.98] data-starting-style:opacity-0">
            {rows.length ? (
              <table className="w-full text-left tabular-nums">
                <thead className="bg-paper text-soft"><tr><th className="py-2 pr-2 pl-4 font-normal">Limit checked</th><th className="px-2 font-normal">This file</th><th className="pr-4 pl-2 font-normal">Limit</th></tr></thead>
                <tbody>
                  {rows.map((l) => (
                    <tr key={l.name} className="border-t align-top">
                      <td className="py-2 pr-2 pl-4"><span className="flex gap-2">{l.ok ? <Check className="mt-[3px] size-3.5 shrink-0 text-quote" aria-label="Passed" /> : <X className="mt-[3px] size-3.5 shrink-0 text-decline" aria-label="Failed" />}{l.name}</span></td>
                      <td className={l.ok ? "px-2 py-2" : "px-2 py-2 font-medium text-decline"}>{l.actual}</td>
                      <td className="py-2 pr-4 pl-2 whitespace-nowrap text-soft">{l.limit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="px-4 py-3 text-pretty">{reason}</p>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

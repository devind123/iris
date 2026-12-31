"use client";

import { PreviewCard } from "@base-ui/react/preview-card";
import { Check, LoaderCircle, X } from "lucide-react";
import Link from "next/link";
import { Tag, type Tone } from "@/components/ui/tag";
import { HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import type { Limit } from "@/lib/limits";
import type { Row } from "@/lib/work";

type Props = Pick<Row, "outcome" | "label" | "short" | "reason"> & { href: string; tone: Tone; limits: { failed: Limit[]; passed: Limit[] } };

/** The recommendation and a few words on why. Hover or focus shows the full reason, and a click opens the file. */
export function Why({ href, outcome, label, tone, short, reason, limits }: Props) {
  const rows = [...limits.failed, ...limits.passed];
  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger delay={150} closeDelay={80} render={<Link href={href} prefetch={false} />} aria-label={`${label}. ${reason}`}
        className="relative z-10 col-span-2 flex min-w-0 flex-col items-start justify-self-start rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand xl:col-span-1 xl:max-w-full">
        <Tag tone={tone} icon={outcome === "hold" ? HOLD_ICON : outcome === "reading" ? LoaderCircle : OUTCOME_ICON[outcome]}>{label}</Tag>
        <span className="mt-0.5 block max-w-full truncate text-[13px] leading-5 text-soft tabular-nums">{short}</span>
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={8} align="start" collisionPadding={16} className="z-50">
          <PreviewCard.Popup className="w-[340px] max-w-[calc(100vw-32px)] origin-(--transform-origin) overflow-hidden rounded-xl bg-white text-[13px] leading-5 shadow-[0_0_0_1px_var(--line),0_12px_32px_#22211f1f] transition-[opacity,scale] duration-150 data-ending-style:scale-[.98] data-ending-style:opacity-0 data-starting-style:scale-[.98] data-starting-style:opacity-0">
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
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}

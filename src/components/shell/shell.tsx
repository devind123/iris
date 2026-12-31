"use client";

import { useState } from "react";
import type { Tone } from "@/components/ui/tag";
import type { Role } from "@/lib/types";
import type { Row } from "@/lib/work";
import { cn } from "@/lib/utils";
import { Rail } from "./rail";

/** What the side panel and search need to know about a file. */
export type FileLink = { id: string; insured: string; business: string | null; broker: string; label: string; tone: Tone; outcome: Row["outcome"]; mine: boolean };
export type LiveRuns = { left: number; of: number };

type Props = { role: Role; files: FileLink[]; liveRuns: LiveRuns; newEmails: number; startCollapsed: boolean; children: React.ReactNode };

/** The side panel and the page. The panel remembers whether it was collapsed. */
export function Shell({ role, files, liveRuns, newEmails, startCollapsed, children }: Props) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const toggle = () => {
    document.cookie = `iris_rail=${collapsed ? "open" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(!collapsed);
  };
  return (
    <div className={cn("min-h-dvh transition-[grid-template-columns] duration-200 ease-(--ease-iris) md:grid", collapsed ? "md:grid-cols-[64px_minmax(0,1fr)]" : "md:grid-cols-[248px_minmax(0,1fr)]")}>
      <Rail role={role} files={files} liveRuns={liveRuns} newEmails={newEmails} collapsed={collapsed} onToggle={toggle} />
      <main className="min-w-0">{children}</main>
    </div>
  );
}

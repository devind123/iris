"use client";

import { useState } from "react";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Rail } from "./rail";

/** The side panel and the page. The panel remembers whether it was collapsed. */
export function Shell({ role, waiting, startCollapsed, children }: { role: Role; waiting: number; startCollapsed: boolean; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const toggle = () => {
    document.cookie = `iris_rail=${collapsed ? "open" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(!collapsed);
  };
  return (
    <div className={cn("min-h-dvh transition-[grid-template-columns] duration-200 ease-(--ease-iris) md:grid", collapsed ? "md:grid-cols-[64px_minmax(0,1fr)]" : "md:grid-cols-[240px_minmax(0,1fr)]")}>
      <Rail role={role} waiting={waiting} collapsed={collapsed} onToggle={toggle} />
      <main className="min-w-0">{children}</main>
    </div>
  );
}

"use client";

import { ChartColumn, ChevronsUpDown, Inbox, ListChecks, PanelLeftClose, PanelLeftOpen, Plus, Zap } from "lucide-react";
import Link from "next/link";
import * as motion from "motion/react-client";
import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { switchRole } from "@/app/actions";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PEOPLE, ROLES } from "@/lib/people";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { Search } from "./search";
import type { FileLink, LiveRuns } from "./shell";

type Props = { role: Role; files: FileLink[]; liveRuns: LiveRuns; newEmails: number; collapsed: boolean; onToggle: () => void };

export function Rail({ role, files, liveRuns, newEmails, collapsed, onToggle }: Props) {
  const path = usePathname();
  const [pending, start] = useTransition();
  const me = PEOPLE[role];
  // Collapsing only applies to the side panel. On phones it is a top bar.
  const hide = collapsed && "md:hidden";
  const links = [
    { href: "/work", name: "My work", icon: ListChecks, on: path.startsWith("/work") || path.startsWith("/cases"), count: files.filter((f) => f.mine).length, what: "waiting for you", look: "border-person-line bg-person-tint text-person-ink" },
    { href: "/inbox", name: "Inbox", icon: Inbox, on: path === "/inbox", count: newEmails, what: "unread", look: "border-transparent bg-brand text-white" },
    { href: "/dashboard", name: "Dashboard", icon: ChartColumn, on: path.startsWith("/dashboard"), count: 0, what: "", look: "" },
  ];
  const Arrow = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside className="flex flex-wrap items-center gap-2 border-b bg-paper px-4 py-3 md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:gap-0 md:overflow-hidden md:border-r md:border-b-0 md:px-3 md:py-4">
      <div className={cn("flex items-center justify-between", collapsed && "md:flex-col md:gap-3")}>
        <Link href="/" aria-label="Iris, start page" className="rounded-md px-1.5"><Logo small={collapsed} /></Link>
        <button type="button" onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? "Expand the side panel" : "Collapse the side panel"} title={collapsed ? "Expand" : "Collapse"}
          className="hidden size-8 cursor-pointer place-items-center rounded-md text-soft transition-colors hover:bg-[#f1f0ee] hover:text-ink focus-visible:outline-2 focus-visible:outline-brand md:grid">
          <Arrow className="size-4" strokeWidth={1.75} />
        </button>
      </div>

      <div className={cn("hidden items-center gap-3 md:mt-6 md:flex", collapsed ? "justify-center" : "px-1.5")} title="Tarnfield Commercial Insurance">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink text-[17px] font-semibold text-white" aria-hidden="true">T</span>
        <span className={cn("leading-tight whitespace-nowrap", hide)}>
          <span className="block text-[18px] font-semibold tracking-[-0.025em]">Tarnfield</span>
          <span className="block text-[13px] text-soft">Commercial Insurance</span>
        </span>
      </div>

      <div className="ml-auto md:mt-5 md:ml-0">
        <Link href="/inbox/new" aria-current={path === "/inbox/new" ? "page" : undefined} title={collapsed ? "New submission" : undefined}
          className={cn("mb-1.5 hidden h-9 items-center gap-2.5 rounded-md bg-white px-2.5 text-sm font-medium shadow-lift transition-shadow hover:shadow-[0_0_0_1px_#d6d3cc,0_2px_6px_#22211f14] focus-visible:outline-2 focus-visible:outline-brand md:flex", collapsed && "md:justify-center md:px-0")}>
          <Plus className="size-4 shrink-0 text-brand" strokeWidth={2.25} /><span className={cn("whitespace-nowrap", collapsed && "md:sr-only")}>New submission</span>
        </Link>
        <Search files={files} collapsed={collapsed} />
      </div>

      <nav className="order-last flex w-full gap-1 md:order-none md:mt-3 md:flex-col md:border-t md:pt-3" aria-label="Main">
        {links.map(({ href, name, icon: Icon, on, count, what, look }) => (
          <Link
            key={href} href={href} aria-current={on ? "page" : undefined} title={collapsed ? name : undefined}
            className={cn("relative isolate flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm whitespace-nowrap text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand", on ? "font-medium text-ink" : "hover:bg-[#f1f0ee]", collapsed && "md:justify-center md:px-0")}
          >
            {on ? <motion.span layoutId="rail-here" transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }} className="absolute inset-0 -z-10 rounded-md bg-[#e9e8e6]" aria-hidden="true" /> : null}
            <Icon className="size-4 shrink-0" strokeWidth={1.75} />
            <span className={cn(hide && "md:sr-only")}>{name}</span>
            {count > 0 ? <span key={count} className={cn("pop ml-auto grid h-5 min-w-5 place-items-center rounded-full border px-1.5 text-xs font-semibold tabular-nums", look, hide)}>{count}<span className="sr-only"> {what}</span></span> : null}
            {count > 0 && collapsed ? <span className="absolute top-1.5 right-2 hidden size-1.5 rounded-full bg-person md:block" aria-hidden="true" /> : null}
          </Link>
        ))}
      </nav>

      <div className="md:mt-auto md:pt-4">
        <p className={cn("mb-2 hidden items-center gap-2 px-2.5 text-[13px] text-soft md:flex", hide)} title="A live run has the agents read a submission. Everyone shares this number, and one person can start up to 8 a day.">
          <Zap className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />{liveRuns.left} of {liveRuns.of} live runs left today
        </p>
        <DropdownMenu>
          <DropdownMenuTrigger className={cn("flex w-full cursor-pointer items-center gap-2.5 rounded-md p-1.5 text-left transition-colors hover:bg-[#f1f0ee] focus-visible:outline-2 focus-visible:outline-brand", pending && "opacity-60", collapsed && "md:justify-center")}>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#ebe4ff] text-xs font-medium text-[#6d28d9]">{me.initials}</span>
            <span className={cn("hidden min-w-0 flex-1 leading-tight whitespace-nowrap sm:block", hide)}>
              <span className="block truncate text-sm font-medium">{me.name}</span>
              <span className="block text-xs text-soft">{me.title}</span>
            </span>
            <ChevronsUpDown className={cn("size-4 text-soft", hide)} />
            <span className="sr-only">Switch role</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Switch user</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={role} onValueChange={(next) => start(() => switchRole(next as Role))}>
                {ROLES.map((r) => (
                  <DropdownMenuRadioItem key={r} value={r} closeOnClick className="py-1.5">
                    <span className="leading-tight"><span className="block">{PEOPLE[r].name}</span><span className="block text-xs text-soft">{PEOPLE[r].title}</span></span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}

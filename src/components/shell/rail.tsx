"use client";

import { ChevronsUpDown, Clock, Inbox, ListChecks, PanelLeftClose, PanelLeftOpen, Plus, Zap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { switchRole } from "@/app/actions";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tile } from "@/components/ui/tile";
import { businessLook } from "@/lib/business-icon";
import { PEOPLE, ROLES } from "@/lib/people";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { Search } from "./search";
import type { FileLink, LiveRuns } from "./shell";

/** How many waiting files to list before pointing to My work. */
const SHOWN = 5;

type Props = { role: Role; files: FileLink[]; liveRuns: LiveRuns; collapsed: boolean; onToggle: () => void };

export function Rail({ role, files, liveRuns, collapsed, onToggle }: Props) {
  const path = usePathname();
  const [pending, start] = useTransition();
  const me = PEOPLE[role];
  const mine = files.filter((f) => f.mine);
  const listed = mine.slice(0, SHOWN);
  // Collapsing only applies to the side panel. On phones it is a top bar.
  const hide = collapsed && "md:hidden";
  const links = [
    { href: "/work", name: "My work", icon: ListChecks, on: path.startsWith("/work") || (path.startsWith("/cases") && !listed.some((f) => path === `/cases/${f.id}`)), count: mine.length },
    { href: "/inbox", name: "Inbox", icon: Inbox, on: path === "/inbox", count: 0 },
    { href: "/time", name: "Time", icon: Clock, on: path.startsWith("/time"), count: 0 },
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
        <Link href="/inbox/new" aria-current={path === "/inbox/new" ? "page" : undefined} title={collapsed ? "Send a submission" : undefined}
          className={cn("mb-1.5 hidden h-9 items-center gap-2.5 rounded-md bg-white px-2.5 text-sm font-medium shadow-lift transition-shadow hover:shadow-[0_0_0_1px_#d6d3cc,0_2px_6px_#22211f14] focus-visible:outline-2 focus-visible:outline-brand md:flex", collapsed && "md:justify-center md:px-0")}>
          <Plus className="size-4 shrink-0 text-brand" strokeWidth={2.25} /><span className={cn("whitespace-nowrap", collapsed && "md:sr-only")}>Send a submission</span>
        </Link>
        <Search files={files} collapsed={collapsed} />
      </div>

      <nav className="order-last flex w-full gap-1 md:order-none md:mt-3 md:flex-col md:border-t md:pt-3" aria-label="Main">
        {links.map(({ href, name, icon: Icon, on, count }) => (
          <Link
            key={href} href={href} aria-current={on ? "page" : undefined} title={collapsed ? name : undefined}
            className={cn("relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm whitespace-nowrap text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand", on ? "bg-[#e9e8e6] font-medium text-ink" : "hover:bg-[#f1f0ee]", collapsed && "md:justify-center md:px-0")}
          >
            <Icon className="size-4 shrink-0" strokeWidth={1.75} />
            <span className={cn(hide && "md:sr-only")}>{name}</span>
            {count > 0 ? <span className={cn("ml-auto grid h-5 min-w-5 place-items-center rounded-full border border-person-line bg-person-tint px-1.5 text-xs font-semibold text-person-ink tabular-nums", hide)}>{count}<span className="sr-only"> waiting for you</span></span> : null}
            {count > 0 && collapsed ? <span className="absolute top-1.5 right-2 hidden size-1.5 rounded-full bg-person md:block" aria-hidden="true" /> : null}
          </Link>
        ))}
      </nav>

      {listed.length ? (
        <nav className="hidden min-h-0 overflow-y-auto md:mt-5 md:block" aria-label="Next for you">
          <p className={cn("mb-1.5 px-2.5 text-xs text-soft", hide)}>Next for you</p>
          <ul className="space-y-0.5">
            {/* No prefetch: loading other cases while an action refreshes this one can blank the page (Next 16.5.3). */}
            {listed.map((f) => {
              const on = path === `/cases/${f.id}`;
              return (
                <li key={f.id}>
                  <Link href={`/cases/${f.id}`} prefetch={false} aria-current={on ? "page" : undefined} title={f.insured}
                    className={cn("flex h-9 items-center gap-2.5 rounded-md px-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand", on ? "bg-[#e9e8e6] font-medium" : "text-soft hover:bg-[#f1f0ee] hover:text-ink", collapsed && "md:justify-center md:px-0")}>
                    <Tile {...businessLook(f.business)} className="size-6 rounded-md [&>svg]:size-3.5" /><span className={cn("truncate", collapsed && "md:sr-only")}>{f.insured}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {mine.length > SHOWN ? <Link href="/work" className={cn("mt-1 block rounded-md px-2.5 py-1.5 text-[13px] text-soft hover:text-ink", hide)}>{mine.length - SHOWN} more in My work</Link> : null}
        </nav>
      ) : null}

      <div className="md:mt-auto md:pt-4">
        <div className={cn("mb-2 hidden rounded-lg border bg-white px-3 py-2.5 md:block", hide)} title="Each live run has the real agents read a submission. The AI is free, so runs are limited.">
          <p className="flex items-center gap-2 text-[13px]"><Zap className="size-3.5 text-[#6d28d9]" strokeWidth={2} aria-hidden="true" />Live runs<span className="ml-auto font-medium tabular-nums">{liveRuns.left} of {liveRuns.of}</span></p>
          <span className="mt-2 block h-1 overflow-hidden rounded-full bg-[#e9e8e6]" aria-hidden="true"><span className="block h-full rounded-full bg-[#7c4fe0]" style={{ width: `${(liveRuns.left / liveRuns.of) * 100}%` }} /></span>
          <p className="mt-1.5 text-xs text-soft">{liveRuns.left ? "left today" : "More tomorrow. Recorded cases still work."}</p>
        </div>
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
              <DropdownMenuLabel>View Iris as someone else</DropdownMenuLabel>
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

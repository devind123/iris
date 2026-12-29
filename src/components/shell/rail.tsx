"use client";

import { ChevronsUpDown, Clock, Inbox, ListChecks } from "lucide-react";
import Link from "next/link";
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

export function Rail({ role, waiting }: { role: Role; waiting: number }) {
  const path = usePathname();
  const [pending, start] = useTransition();
  const me = PEOPLE[role];
  const links = [
    { href: "/work", name: "My work", icon: ListChecks, on: path.startsWith("/work") || path.startsWith("/cases"), count: waiting },
    { href: "/inbox", name: "Inbox", icon: Inbox, on: path.startsWith("/inbox"), count: 0 },
    { href: "/time", name: "Time", icon: Clock, on: path.startsWith("/time"), count: 0 },
  ];

  return (
    <aside className="flex flex-wrap items-center gap-2 border-b bg-muted px-4 py-3 md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:border-r md:border-b-0 md:px-3 md:py-5">
      <Link href="/" className="rounded-md px-2 md:mb-1" aria-label="Iris, start page"><Logo /></Link>
      <p className="hidden px-2 text-[13px] text-soft md:mb-5 md:block">Tarnfield Commercial Insurance</p>
      <nav className="order-last flex w-full gap-1 md:order-none md:flex-col" aria-label="Main">
        {links.map(({ href, name, icon: Icon, on, count }) => (
          <Link
            key={href} href={href} aria-current={on ? "page" : undefined}
            className={cn("flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm text-soft transition-colors hover:text-ink", on && "bg-white text-ink shadow-[0_0_0_1px_var(--line)]")}
          >
            <Icon className="size-4" strokeWidth={1.75} />
            {name}
            {count > 0 ? <span className="figure ml-auto pl-2 text-person-ink">{count}<span className="sr-only"> waiting for you</span></span> : null}
          </Link>
        ))}
      </nav>
      <div className="ml-auto md:mt-auto md:ml-0">
        <DropdownMenu>
          <DropdownMenuTrigger className={cn("flex w-full items-center gap-2.5 rounded-md p-2 text-left transition-colors hover:bg-white", pending && "opacity-60")}>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-navy text-xs text-white">{me.initials}</span>
            <span className="hidden min-w-0 flex-1 leading-tight sm:block">
              <span className="block truncate text-sm">{me.name}</span>
              <span className="block text-xs text-soft">{me.title}</span>
            </span>
            <ChevronsUpDown className="size-4 text-soft" />
            <span className="sr-only">Switch role</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel>View Iris as. For this demo only.</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={role} onValueChange={(next) => start(() => switchRole(next as Role))}>
                {ROLES.map((r) => (
                  <DropdownMenuRadioItem key={r} value={r} closeOnClick className="py-1.5">
                    <span><span className="block">{PEOPLE[r].title}</span><span className="block text-xs text-soft">{PEOPLE[r].name}</span></span>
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

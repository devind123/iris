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
import { businessIcon } from "@/lib/icons";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

import { Logo } from "./logo";

const ITEM = "flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-white/88 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-white";

export function Rail({ role, waiting, next }: { role: Role; waiting: number; next: { id: string; insured: string; business: string | null }[] }) {
  const path = usePathname();
  const [pending, start] = useTransition();
  const me = PEOPLE[role];
  const links = [
    { href: "/work", name: "My work", icon: ListChecks, on: path.startsWith("/work") || path.startsWith("/cases"), count: waiting },
    { href: "/inbox", name: "Inbox", icon: Inbox, on: path.startsWith("/inbox"), count: 0 },
    { href: "/time", name: "Time", icon: Clock, on: path.startsWith("/time"), count: 0 },
  ];

  return (
    <aside className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-white md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:gap-0 md:px-3 md:py-4">
      <Link href="/" aria-label="Iris, start page" className="rounded-lg px-3 py-1 focus-visible:outline-2 focus-visible:outline-white md:mb-4"><Logo light /></Link>

      <div className="hidden items-center gap-3 rounded-xl bg-white/10 p-3 shadow-[inset_0_0_0_1px_#ffffff1f] md:flex">
        <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-white text-[22px] font-semibold tracking-[-0.04em] text-navy" aria-hidden="true">T</span>
        <span className="min-w-0 leading-tight">
          <span className="block text-[19px] font-semibold tracking-[-0.025em]">Tarnfield</span>
          <span className="mt-0.5 block text-[13px] text-white/88">Commercial Insurance</span>
        </span>
      </div>

      <nav className="order-last flex w-full gap-1 md:order-none md:mt-6 md:flex-col" aria-label="Main">
        {links.map(({ href, name, icon: Icon, on, count }) => (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn(ITEM, on && "bg-white font-medium text-night hover:bg-white hover:text-night")}>
            <Icon className="size-[18px]" strokeWidth={1.75} />{name}
            {count > 0 ? <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-person-ink px-1.5 text-xs font-semibold text-white tabular-nums">{count}<span className="sr-only"> waiting for you</span></span> : null}
          </Link>
        ))}
      </nav>

      {next.length ? (
        <nav className="mt-7 hidden min-h-0 overflow-y-auto md:block" aria-label="Next for you">
          <p className="mb-1.5 px-3 text-xs text-white/75">Next for you</p>
          {next.map((f) => {
            const Icon = businessIcon(f.business);
            const on = path === `/cases/${f.id}`;
            return (
              <Link key={f.id} href={`/cases/${f.id}`} aria-current={on ? "page" : undefined} className={cn(ITEM, "h-11", on && "bg-white/14 text-white")}>
                <Icon className="size-[18px] shrink-0" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 truncate">{f.insured}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}

      <div className="ml-auto md:mt-auto md:ml-0">
        <DropdownMenu>
          <DropdownMenuTrigger className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white md:bg-white/6 md:p-3", pending && "opacity-60")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(150deg,#8fc1f2,#4d95d8)] text-[13px] font-semibold text-night">{me.initials}</span>
            <span className="hidden min-w-0 flex-1 leading-tight sm:block">
              <span className="block truncate text-sm font-medium">{me.name}</span>
              <span className="mt-0.5 block text-xs text-white/88">{me.title}</span>
            </span>
            <ChevronsUpDown className="size-4 text-white/88" />
            <span className="sr-only">Switch role</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <DropdownMenuGroup>
              <DropdownMenuLabel>View Iris as someone else</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={role} onValueChange={(next) => start(() => switchRole(next as Role))}>
                {ROLES.map((r) => (
                  <DropdownMenuRadioItem key={r} value={r} closeOnClick className="gap-3 py-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky text-xs font-semibold text-navy">{PEOPLE[r].initials}</span>
                    <span className="leading-tight"><span className="block font-medium">{PEOPLE[r].name}</span><span className="mt-0.5 block text-xs text-soft">{PEOPLE[r].title}</span></span>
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

"use client";

import { LoaderCircle, Search as SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tag } from "@/components/ui/tag";
import { Tile } from "@/components/ui/tile";
import { businessLook } from "@/lib/business-icon";
import { HOLD_ICON, OUTCOME_ICON } from "@/lib/icons";
import { cn } from "@/lib/utils";
import type { FileLink } from "./shell";

const never = () => () => {};
const shortcut = () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K");

/** Finds a file by business, trade or broker. Opens with Cmd+K or Ctrl+K. */
export function Search({ files, collapsed }: { files: FileLink[]; collapsed: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const router = useRouter();
  const list = useId();
  const picked = useRef<HTMLLIElement>(null);
  const keys = useSyncExternalStore(never, shortcut, () => "⌘K");

  const change = (next: boolean) => { setOpen(next); setText(""); setAt(0); };
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      setOpen((now) => !now); setText(""); setAt(0);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  useEffect(() => picked.current?.scrollIntoView({ block: "nearest" }), [at]);

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = files
    .filter((f) => words.every((w) => `${f.insured} ${f.business ?? ""} ${f.broker} ${f.label}`.toLowerCase().includes(w)))
    .toSorted((a, b) => Number(b.mine) - Number(a.mine));
  const go = (file: FileLink | undefined) => { if (file) { change(false); router.push(`/cases/${file.id}`); } };

  return (
    <>
      <button type="button" onClick={() => change(true)} title={collapsed ? `Search, ${keys}` : undefined} aria-label="Search files"
        className={cn("flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm text-soft transition-colors hover:bg-[#f1f0ee] hover:text-ink focus-visible:outline-2 focus-visible:outline-brand md:w-full", collapsed && "md:justify-center md:px-0")}>
        <SearchIcon className="size-4 shrink-0" strokeWidth={1.75} />
        <span className={cn("hidden md:inline", collapsed && "md:hidden")}>Search</span>
        <kbd className={cn("ml-auto hidden font-sans text-xs md:inline", collapsed && "md:hidden")}>{keys}</kbd>
      </button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent showCloseButton={false} className="top-[14vh] translate-y-0 gap-0 overflow-hidden p-0 shadow-[0_16px_48px_#22211f2e] sm:max-w-[560px]">
          <DialogTitle className="sr-only">Search files</DialogTitle>
          <div className="flex items-center gap-3 border-b px-4">
            <SearchIcon className="size-4 shrink-0 text-soft" strokeWidth={1.75} aria-hidden="true" />
            <input
              autoFocus value={text} onChange={(e) => { setText(e.target.value); setAt(0); }} placeholder="Business, trade, broker or status"
              role="combobox" aria-expanded="true" aria-controls={list} aria-activedescendant={found[at] ? `${list}-${found[at].id}` : undefined} aria-label="Search files" autoComplete="off" spellCheck={false}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((n) => Math.max(0, Math.min(found.length - 1, n + (e.key === "ArrowDown" ? 1 : -1)))); }
                if (e.key === "Enter") { e.preventDefault(); go(found[at]); }
              }}
              className="h-12 w-full bg-transparent text-base outline-none placeholder:text-soft"
            />
          </div>
          <ul id={list} role="listbox" aria-label="Files" className="max-h-[min(420px,56vh)] overflow-y-auto p-2">
            {found.map((f, i) => (
              <li key={f.id} id={`${list}-${f.id}`} ref={i === at ? picked : undefined} role="option" aria-selected={i === at} onClick={() => go(f)} onMouseMove={() => setAt(i)}
                className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2", i === at && "bg-[#f1f0ee]")}>
                <Tile {...businessLook(f.business)} className="size-9" />
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px] leading-5 font-medium">{f.insured}</span><span className="block truncate text-[13px] leading-5 text-soft">{f.broker}</span></span>
                <Tag tone={f.tone} icon={f.outcome === "hold" ? HOLD_ICON : f.outcome === "reading" ? LoaderCircle : OUTCOME_ICON[f.outcome]}>{f.label}</Tag>
              </li>
            ))}
          </ul>
          <p role="status" className={found.length ? "sr-only" : "px-4 pt-2 pb-6 text-center text-soft"}>{found.length ? `${found.length} found` : "No file matches that. Try the business or the broker's name."}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}

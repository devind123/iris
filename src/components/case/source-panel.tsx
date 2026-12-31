"use client";

import { X } from "lucide-react";
import * as motion from "motion/react-client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Slide } from "@/components/ui/slide";
import { keysOf } from "@/lib/source";
import type { Doc, SourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = { caseId: string; documents: Doc[]; source: SourceRef | null; onSelect: (ref: SourceRef) => void; open: boolean; onClose: () => void };

/** The broker's own document, beside the case, with every row the selected value came from marked. */
export function SourcePanel({ caseId, documents, source, onSelect, open, onClose }: Props) {
  const doc = documents.find((d) => d.id === source?.doc) ?? documents[0];
  const page = useRef<HTMLDivElement>(null);
  const marks = source && source.doc === doc?.id ? keysOf(source).filter(Boolean) : [];
  const mark = marks.join("|");

  useEffect(() => {
    page.current?.querySelector("[data-marked]")?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
  }, [doc?.id, mark]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);

  if (!doc) return null;
  return (
    <aside aria-label="Source document" className={cn("rise min-w-0 bg-muted xl:static xl:flex xl:h-dvh xl:flex-col xl:border-l", open ? "fixed inset-0 z-40 flex flex-col" : "hidden")}>
      <div className="flex items-start gap-2 border-b px-5 py-3">
        <div className="flex flex-1 flex-wrap gap-1" role="group" aria-label="Documents">
          {documents.map((d) => (
            <button key={d.id} type="button" title={d.name} aria-pressed={d.id === doc.id} onClick={() => onSelect({ doc: d.id, key: "", where: d.name })}
              className={cn("relative isolate cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand", d.id === doc.id && "text-ink")}>
              {d.id === doc.id ? <Slide id="doc-here" className="rounded-md bg-white shadow-[0_0_0_1px_var(--line)]" /> : null}
              {d.name.replace(/\.\w+$/, "")}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="icon" className="xl:hidden" onClick={onClose} aria-label="Close document"><X /></Button>
      </div>
      <div className="relative flex-1 overflow-auto p-4 md:p-6">
        <motion.div key={doc.id} ref={page} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}>
          {doc.kind === "pages" ? <Pages caseId={caseId} doc={doc} marks={marks} /> : doc.kind === "sheet" ? <Sheet doc={doc} marks={marks} /> : doc.kind === "email" ? <EmailText doc={doc} marks={marks} />
            : <p className="rounded-lg bg-white p-6 shadow-lift">This file couldn&apos;t be opened. {doc.reason}</p>}
        </motion.div>
      </div>
    </aside>
  );
}

function Pages({ caseId, doc, marks }: { caseId: string; doc: Extract<Doc, { kind: "pages" }>; marks: string[] }) {
  const boxes = marks.flatMap((mark) => {
    const [page, box] = mark.split(":");
    if (!box) return [];
    const [x, y, w, h] = box.split(",").map(Number);
    return [{ mark, page: Number(page), x, y, w, h }];
  });
  return (
    <div className="mx-auto max-w-[760px] space-y-4">
      {Array.from({ length: doc.pages }, (_, i) => (
        <div key={i} className="relative overflow-hidden rounded-lg bg-white shadow-lift" style={{ aspectRatio: "8.5 / 11" }}>
          {/* The page is private to this visitor, so it can't go through the image optimiser. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/cases/${caseId}/docs/${doc.id}/${i + 1}?v=2`} alt={`${doc.name}, page ${i + 1}`} className="block w-full" />
          {boxes.filter((b) => b.page === i + 1).map(({ mark, x, y, w, h }) => (
            <motion.span key={mark} data-marked initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
              className="absolute rounded-[3px] bg-[#a5a8ff]/30 shadow-[0_0_0_1.5px_var(--brand)] mix-blend-multiply" style={{ left: `${x - 0.6}%`, top: `${y - 0.35}%`, width: `${w + 1.2}%`, height: `${h + 0.7}%` }} />
          ))}
        </div>
      ))}
      {doc.scan ? <p className="text-sm text-soft">This page is a scan. Two AI models read it separately.</p> : null}
    </div>
  );
}

function Sheet({ doc, marks }: { doc: Extract<Doc, { kind: "sheet" }>; marks: string[] }) {
  const marked = new Set(marks);
  return (
    <div className="overflow-x-auto rounded-lg bg-white shadow-lift">
      <table className="w-full border-collapse text-left text-[13px]">
        <thead><tr><th className="sticky left-0 border-r border-b bg-muted" /><>{doc.columns.map((c) => <th key={c} className="border-r border-b bg-muted px-2.5 py-1 text-center font-mono text-[11px] font-normal text-soft last:border-r-0">{c}</th>)}</></tr></thead>
        <tbody>
          {doc.rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="sticky left-0 border-r border-b bg-muted px-2 text-right font-mono text-[11px] font-normal text-soft">{r.key}</th>
              {r.cells.map((value, i) => {
                const on = marked.has(r.key) || marked.has(`${r.key}.${doc.columns[i]}`);
                return (
                  <td key={doc.columns[i]} data-marked={on || undefined} className={cn("max-w-[260px] border-r border-b px-2.5 py-1.5 whitespace-nowrap tabular-nums transition-colors duration-300 last:border-r-0", on && "bg-brand-tint shadow-[inset_0_0_0_2px_var(--brand)]")}>
                    {value ? (/^\d{5,}$/.test(value) ? Number(value).toLocaleString("en-US") : value) : on ? <span className="text-soft">blank</span> : ""}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmailText({ doc, marks }: { doc: Extract<Doc, { kind: "email" }>; marks: string[] }) {
  return (
    <div className="mx-auto max-w-[760px] space-y-2 rounded-lg bg-white p-6 shadow-lift md:p-8">
      {doc.lines.map((l, i) => (
        <p key={l.key} data-marked={marks.includes(l.key) || undefined} className={cn("-mx-2 rounded px-2 py-0.5", i === 0 && "mb-3 font-medium", marks.includes(l.key) && "bg-brand-tint shadow-[0_0_0_2px_var(--brand)]")}>{l.text}</p>
      ))}
    </div>
  );
}

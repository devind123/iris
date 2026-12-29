"use client";

import { X } from "lucide-react";
import * as motion from "motion/react-client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { Doc, SourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = { documents: Doc[]; source: SourceRef; onSelect: (ref: SourceRef) => void; open: boolean; onClose: () => void };

/** The broker's document, beside the case, with the selected value marked. */
export function SourcePanel({ documents, source, onSelect, open, onClose }: Props) {
  const doc = documents.find((d) => d.id === source.doc) ?? documents[0];
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => {
    page.current?.querySelector("[data-marked]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [source]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);

  return (
    <aside aria-label="Source document" className={cn("bg-muted xl:static xl:flex xl:h-dvh xl:flex-col xl:border-l", open ? "fixed inset-0 z-40 flex flex-col" : "hidden")}>
      <div className="flex items-start gap-2 border-b px-5 py-3">
        <div className="flex flex-1 flex-wrap gap-1" role="group" aria-label="Documents">
          {documents.map((d) => (
            <button key={d.id} type="button" aria-pressed={d.id === doc.id} onClick={() => onSelect({ doc: d.id, key: "", where: d.name })}
              className={cn("rounded-md px-2.5 py-1.5 text-[13px] text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-navy", d.id === doc.id && "bg-white text-ink shadow-[0_0_0_1px_var(--line)]")}>
              {d.name}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="icon" className="xl:hidden" onClick={onClose} aria-label="Close document"><X /></Button>
      </div>
      <div className="flex-1 overflow-y-auto p-5 md:p-8">
        <motion.div key={doc.id} ref={page} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
          className="mx-auto min-h-[560px] max-w-[640px] rounded-lg bg-white p-6 shadow-lift md:p-8">
          <h2 className="mb-6 text-lg tracking-[-0.02em]">{doc.title}</h2>
          <Page doc={doc} mark={source.key} />
        </motion.div>
      </div>
    </aside>
  );
}

function Mark({ on, children }: { on: boolean; children: React.ReactNode }) {
  return <span data-marked={on || undefined} className={cn("rounded transition-[background-color,box-shadow] duration-300", on && "bg-sky shadow-[0_0_0_4px_var(--sky),0_0_0_5.5px_var(--navy)]")}>{children}</span>;
}

function Page({ doc, mark }: { doc: Doc; mark: string }) {
  if (doc.kind === "note") return <div className="space-y-4 leading-relaxed">{doc.paragraphs.map((p) => <p key={p.key}><Mark on={p.key === mark}>{p.text}</Mark></p>)}</div>;
  if (doc.kind === "form") {
    return (
      <div className="space-y-7">
        {doc.sections.map((s) => (
          <section key={s.title}>
            <h3 className="mb-1 text-sm text-soft">{s.title}</h3>
            <dl className="border-t">
              {s.rows.map((r) => (
                <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-4 border-b py-2.5 text-sm"><dt className="text-soft">{r.label}</dt><dd><Mark on={r.key === mark}>{r.value}</Mark></dd></div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    );
  }
  return (
    <div className="-mx-2 overflow-x-auto px-2 pb-3">
      <table className="w-full border-collapse text-left text-[13px]">
        <thead><tr>{doc.columns.map((c, i) => <th key={c} className={cn("border-b py-2 pr-4 font-normal whitespace-nowrap text-soft", i === 0 && "sticky -left-2 bg-white pl-2")}>{c}</th>)}</tr></thead>
        <tbody>
          {doc.rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((value, i) => {
                const on = `${r.key}.${i}` === mark;
                return <td key={i} className={cn("border-b py-3 pr-4 tabular-nums", i > 1 && "whitespace-nowrap", i === 0 && "sticky -left-2 bg-white pl-2")}><Mark on={on}>{value || (on ? <span className="px-2 text-soft">blank</span> : "")}</Mark></td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

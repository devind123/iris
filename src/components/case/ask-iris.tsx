"use client";

import { ArrowUp, FileSpreadsheet, FileText, Mail, Scale, ScrollText, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { askIris } from "@/app/actions";
import { IrisMark } from "@/components/shell/logo";
import { sameRef } from "@/lib/source";
import type { AnswerSource, Doc, SourceRef, Turn } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  id: string; insured: string; documents: Doc[]; turns: Turn[]; suggestions: string[];
  selected: SourceRef | null; onSource: (ref: SourceRef) => void; onTab: (tab: "brief" | "emails" | "record") => void;
};
const TAB_ICON: Record<"brief" | "emails" | "record", LucideIcon> = { brief: Scale, emails: Mail, record: ScrollText };

/** A bar at the foot of the case. It opens into a conversation about this one file, beside the documents it cites. */
export function AskIris({ id, insured, documents, turns: saved, suggestions, selected, onSource, onTab }: Props) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState(saved);
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const bar = useRef<HTMLButtonElement>(null);
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => { if (open) field.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: turns.length ? "smooth" : "auto" }); }, [open, turns.length, asking, error]);

  const close = () => { setOpen(false); requestAnimationFrame(() => bar.current?.focus({ preventScroll: true })); };
  const send = async (question: string) => {
    const q = question.trim();
    if (!q || asking) return;
    setAsking(q); setText(""); setError(null);
    const result = await askIris({ id, question: q }).catch(() => ({ error: "Iris couldn't be reached. Check your connection and try again." }));
    if ("turn" in result) setTurns((t) => [...t, result.turn]);
    // Keep anything typed while waiting; otherwise give the question back to try again.
    else { setError(result.error); setText((t) => t || q); }
    setAsking(null);
  };

  /** The rest of the case is behind this panel, so it steps aside to show the place. */
  const goTo = (tab: "brief" | "emails" | "record") => {
    setOpen(false);
    onTab(tab);
    requestAnimationFrame(() => (tab === "brief" ? document.getElementById("rules") : document.querySelector('[role="tablist"]'))?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className="pointer-events-none sticky bottom-0 z-20 -mx-1 mt-auto h-[76px] shrink-0 bg-linear-to-t from-white from-60% to-transparent">
      <div className="absolute inset-x-1 bottom-4 mx-auto max-w-[840px] *:pointer-events-auto">
        {open ? (
          <section aria-label="Ask Iris" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}
            className="ask-open flex max-h-[min(70dvh,560px)] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_var(--line),0_24px_60px_-12px_#22211f38]">
            <header className="flex h-13 shrink-0 items-center gap-2.5 border-b pr-2.5 pl-4">
              <IrisMark className="size-5" />
              <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em]">Ask Iris</h2>
              <button type="button" onClick={close} aria-label="Close Ask Iris" className="grid size-8 cursor-pointer place-items-center rounded-md text-soft transition-colors hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"><X className="size-4" /></button>
            </header>
            <div ref={thread} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5" aria-live="polite">
              {!turns.length && !asking ? <p className="text-[15px] text-soft">Answers come only from this file, with the source beside them.</p> : null}
              {turns.map((t) => (
                <div key={t.id} className="space-y-3">
                  <Question>{t.question}</Question>
                  <div className="rise flex gap-3">
                    <IrisMark className="mt-0.5 size-5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] leading-6 whitespace-pre-line">{t.answer}</p>
                      {t.sources.length ? <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Sources">{t.sources.map((s, i) => <li key={i}><Source source={s} onTab={goTo} {...{ documents, selected, onSource }} /></li>)}</ul> : null}
                    </div>
                  </div>
                </div>
              ))}
              {asking ? <div className="space-y-3"><Question>{asking}</Question><p className="flex items-center gap-3 text-[15px]"><span className="thinking mx-0.5 shrink-0" aria-hidden="true" /><span className="iris-shimmer">Reading the file</span></p></div> : null}
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            </div>
            {!asking ? (
              <div className="flex shrink-0 flex-wrap gap-2 px-4 pb-3">
                {suggestions.filter((s) => !turns.some((t) => t.question === s)).map((s) => (
                  <button key={s} type="button" onClick={() => void send(s)} className="cursor-pointer rounded-full px-3 py-1.5 text-left text-[13px] shadow-[0_0_0_1px_var(--line)] transition-colors hover:bg-brand-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-brand">{s}</button>
                ))}
              </div>
            ) : null}
            <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="mx-3 mb-3 flex shrink-0 items-end gap-2 rounded-xl border border-input py-1.5 pr-1.5 pl-3.5 transition-shadow focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
              <textarea ref={field} value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={400} aria-label="Your question" placeholder="Ask about this file"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }}
                className="field-sizing-content max-h-28 min-h-8 flex-1 resize-none bg-transparent py-1 text-base leading-6 outline-none placeholder:text-soft" />
              <button type="submit" disabled={!text.trim() || asking !== null} aria-label="Ask" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg bg-ink text-white transition-[background-color,opacity,scale] active:scale-95 disabled:cursor-default disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><ArrowUp className="size-4" strokeWidth={2.25} /></button>
            </form>
          </section>
        ) : (
          <button ref={bar} type="button" onClick={() => setOpen(true)}
            className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-full bg-white pr-2 pl-4 text-left shadow-[0_0_0_1px_var(--line),0_10px_30px_-8px_#22211f33] transition-shadow hover:shadow-[0_0_0_1px_#cfd0f8,0_12px_34px_-8px_#4547e84d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <IrisMark className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-[15px] text-soft"><span className="font-medium text-ink">Ask Iris</span> about {insured}</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-white" aria-hidden="true"><ArrowUp className="size-4" strokeWidth={2.25} /></span>
          </button>
        )}
      </div>
    </div>
  );
}

const Question = ({ children }: { children: React.ReactNode }) => <p className="rise ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-muted px-3.5 py-2 text-[15px] leading-6">{children}</p>;

function Source({ source, documents, selected, onSource, onTab }: { source: AnswerSource } & Pick<Props, "documents" | "selected" | "onSource" | "onTab">) {
  const tab = "tab" in source;
  const kind = tab ? null : documents.find((d) => d.id === source.ref.doc)?.kind;
  const Icon = tab ? TAB_ICON[source.tab] : kind === "sheet" ? FileSpreadsheet : kind === "email" ? Mail : FileText;
  const on = !tab && sameRef(source.ref, selected);
  return (
    <button type="button" aria-pressed={tab ? undefined : on} onClick={() => (tab ? onTab(source.tab) : onSource(source.ref))}
      className={cn("flex max-w-full cursor-pointer items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[13px] text-soft transition-colors hover:bg-brand-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-brand", on && "bg-brand-tint text-brand")}>
      <Icon className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span className="truncate">{tab ? source.label : source.ref.where}</span>
    </button>
  );
}

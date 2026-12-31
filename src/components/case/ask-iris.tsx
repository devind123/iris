"use client";

import { ArrowUp, FileSpreadsheet, FileText, Mail, Scale, ScrollText, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { askIris } from "@/app/actions";
import { IrisMark } from "@/components/shell/logo";
import { sameRef } from "@/lib/source";
import type { AnswerSource, Doc, SourceRef, Turn } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AnswerView, Tests } from "./answer-view";

export type AskProps = {
  id: string; insured: string; turns: Turn[]; suggestions: string[]; onTab: (tab: "brief" | "emails" | "record") => void;
};
type Props = AskProps & { documents: Doc[]; /** True while this side of the panel is showing. */ on: boolean; selected: SourceRef | null; onSource: (ref: SourceRef) => void };
const TAB_ICON: Record<"brief" | "emails" | "record", LucideIcon> = { brief: Scale, emails: Mail, record: ScrollText };

/** A conversation about this one file. */
export function AskIris({ id, insured, documents, turns: saved, suggestions, on, selected, onSource, onTab }: Props) {
  const [turns, setTurns] = useState(saved);
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<HTMLDivElement>(null);

  // On a phone this would throw the keyboard over the conversation.
  useEffect(() => { if (on && window.matchMedia("(pointer: fine)").matches) field.current?.focus({ preventScroll: true }); }, [on]);
  useEffect(() => { thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" }); }, [on, turns.length, asking, error]);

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
  const ideas = suggestions.filter((s) => !turns.some((t) => t.question === s));
  const fresh = !turns.length && !asking;

  return (
    <section aria-label="Ask Iris" className={cn("min-h-0 flex-1 flex-col", on ? "flex" : "hidden")}>
      <div ref={thread} className="min-h-0 flex-1 overflow-y-auto px-5 py-6" aria-live="polite">
        <div className={cn("mx-auto max-w-[680px] space-y-7", fresh && "grid h-full place-items-center")}>
          {fresh ? (
            <div className="rise text-center">
              <IrisMark className="mx-auto size-10" />
              <h2 className="mt-4 text-lg font-semibold tracking-[-0.02em] text-balance">Ask about {insured}</h2>
              <p className="mx-auto mt-1 max-w-[36ch] text-sm text-soft">Answers, tables and charts from this file, each with its source.</p>
            </div>
          ) : null}
          {turns.map((t) => (
            <div key={t.id} className="space-y-4">
              <Question>{t.question}</Question>
              <div className="rise flex gap-3">
                <IrisMark className="mt-0.5 size-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] leading-6 whitespace-pre-line">{t.answer}</p>
                  {t.view ? <AnswerView view={t.view} /> : null}
                  {t.tests.length ? <Tests tests={t.tests} /> : null}
                  {t.sources.length ? <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Sources">{t.sources.map((s, i) => <li key={i} className="max-w-full"><Source source={s} {...{ documents, selected, onSource, onTab }} /></li>)}</ul> : null}
                </div>
              </div>
            </div>
          ))}
          {asking ? <div className="space-y-4"><Question>{asking}</Question><p className="flex items-center gap-3 text-[15px]"><span className="thinking mx-0.5 shrink-0" aria-hidden="true" /><span className="iris-shimmer">Reading the file</span></p></div> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>
      </div>
      <div className="mx-auto w-full max-w-[720px] shrink-0 px-5 pb-5">
        {ideas.length && !asking ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {ideas.map((s) => (
              <button key={s} type="button" onClick={() => void send(s)} className="cursor-pointer rounded-full bg-white px-3 py-1.5 text-left text-[13px] shadow-[0_0_0_1px_var(--line)] transition-colors hover:bg-brand-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-brand">{s}</button>
            ))}
          </div>
        ) : null}
        <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex items-end gap-2 rounded-2xl border border-input bg-white py-2 pr-2 pl-4 shadow-[0_6px_20px_-8px_#22211f26] transition-shadow focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
          <textarea ref={field} value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={400} aria-label="Your question" placeholder="Ask about this file"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }}
            className="field-sizing-content max-h-32 min-h-9 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-base leading-6 outline-none placeholder:text-soft" />
          <button type="submit" disabled={!text.trim() || asking !== null} aria-label="Ask" className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl bg-ink text-white transition-[background-color,opacity,scale] active:scale-95 disabled:cursor-default disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><ArrowUp className="size-4" strokeWidth={2.25} /></button>
        </form>
      </div>
    </section>
  );
}

const Question = ({ children }: { children: React.ReactNode }) => <p className="rise ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#ebe9e5] px-3.5 py-2 text-[15px] leading-6">{children}</p>;

function Source({ source, documents, selected, onSource, onTab }: { source: AnswerSource } & Pick<Props, "documents" | "selected" | "onSource" | "onTab">) {
  const tab = "tab" in source;
  const kind = tab ? null : documents.find((d) => d.id === source.ref.doc)?.kind;
  const Icon = tab ? TAB_ICON[source.tab] : kind === "sheet" ? FileSpreadsheet : kind === "email" ? Mail : FileText;
  const on = !tab && sameRef(source.ref, selected);
  return (
    <button type="button" aria-pressed={tab ? undefined : on} onClick={() => (tab ? onTab(source.tab) : onSource(source.ref))}
      className={cn("flex max-w-full cursor-pointer items-center gap-1.5 rounded-md bg-white px-2 py-1 text-[13px] shadow-[0_0_0_1px_var(--line)] text-soft transition-colors hover:bg-brand-tint hover:text-brand focus-visible:outline-2 focus-visible:outline-brand", on && "bg-brand-tint text-brand")}>
      <Icon className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span className="truncate">{tab ? source.label : source.ref.where}</span>
    </button>
  );
}

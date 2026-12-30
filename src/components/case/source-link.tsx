import type { SourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The value itself is the button: press it to see where it came from. */
export function SourceLink({ source, selected, onSource, children }: {
  source: SourceRef | null; selected: SourceRef | null; onSource: (ref: SourceRef) => void; children: React.ReactNode;
}) {
  if (!source) return <span>{children}</span>;
  const on = selected !== null && source.doc === selected.doc && source.key === selected.key;
  return (
    <button
      type="button" onClick={() => onSource(source)} aria-pressed={on} title={`Show in ${source.where}`}
      className={cn(
        "-mx-1.5 rounded px-1.5 py-0.5 text-left underline decoration-input decoration-dotted underline-offset-4 transition-colors hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand",
        on && "bg-brand-tint decoration-transparent",
      )}
    >
      {children}
    </button>
  );
}

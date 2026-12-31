/** The eye on its own, wherever Iris speaks. */
export function IrisMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="15" className="fill-brand" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="#fff" strokeWidth="2.4" />
      <circle cx="19" cy="13" r="3.4" fill="#fff" />
    </svg>
  );
}

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <IrisMark />
      <span className={`text-lg tracking-[-0.03em] ${small ? "md:hidden" : ""}`}>Iris</span>
    </span>
  );
}

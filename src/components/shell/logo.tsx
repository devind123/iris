export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <circle cx="16" cy="16" r="15" className="fill-navy" />
        <circle cx="16" cy="16" r="9" fill="none" stroke="#fff" strokeWidth="2.4" />
        <circle cx="19" cy="13" r="3.4" fill="#fff" />
      </svg>
      <span className="text-xl tracking-[-0.03em]">Iris</span>
    </span>
  );
}

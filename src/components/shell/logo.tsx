export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill={light ? "#fff" : "#043e77"} />
        <circle cx="16" cy="16" r="9" fill="none" stroke={light ? "#043e77" : "#fff"} strokeWidth="2.4" />
        <circle cx="19" cy="13" r="3.4" fill={light ? "#043e77" : "#fff"} />
      </svg>
      <span className={`text-xl font-medium tracking-[-0.03em] ${light ? "text-white" : ""}`}>Iris</span>
    </span>
  );
}

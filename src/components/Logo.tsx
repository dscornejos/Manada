export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-heading text-2xl font-bold">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8">
        <path
          d="M4 7 Q16 17 28 7"
          fill="none"
          stroke="#c93545"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="16" cy="14.5" r="2.5" fill="none" stroke="#14302c" strokeWidth="1.5" />
        <circle cx="16" cy="23" r="7" fill="#14302c" />
      </svg>
      Manada
    </span>
  );
}

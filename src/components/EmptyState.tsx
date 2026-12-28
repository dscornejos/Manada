import type { ReactNode } from "react";

/** Un collar que todavía no tiene chapita. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-list bg-surface px-6 py-10 text-center">
      <svg viewBox="0 0 96 72" aria-hidden="true" fill="none" className="mb-1 w-24 text-field">
        <path d="M8 10q40 24 80 0" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
        <circle cx="48" cy="28" r="4" stroke="currentColor" strokeWidth="2" />
        <circle cx="48" cy="50" r="18" stroke="currentColor" strokeWidth="2" strokeDasharray="5 5" />
      </svg>
      <h2>{title}</h2>
      <p className="max-w-prose text-muted">{children}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

import type { ReactNode } from "react";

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
    <div className="flex flex-col items-start gap-3 rounded-list border-2 border-dashed border-line px-5 py-8">
      <h2>{title}</h2>
      <p className="max-w-prose text-muted">{children}</p>
      {action}
    </div>
  );
}

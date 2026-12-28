import type { ReactNode } from "react";

export function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="px-4 py-3">
      <dt className="text-sm text-muted">{nombre}</dt>
      <dd className="break-words whitespace-pre-line">{children}</dd>
    </div>
  );
}

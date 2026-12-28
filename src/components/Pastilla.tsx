import type { ComponentProps, ReactNode } from "react";

/** Una opción corta para elegir de un toque, como el nombre de una mascota. */
export function Pastilla({
  children,
  ...props
}: Omit<ComponentProps<"input">, "type" | "className"> & { children: ReactNode }) {
  return (
    <label className="flex min-h-12 max-w-full cursor-pointer items-center gap-3 rounded-input border border-field bg-surface px-3 has-checked:border-2 has-checked:border-ink has-checked:font-bold">
      <input {...props} type="radio" className="size-4 shrink-0 accent-primary" />
      <span className="min-w-0 break-words">{children}</span>
    </label>
  );
}

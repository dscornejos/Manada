import type { ReactNode } from "react";
import { cx } from "./cx";

/** Aviso del formulario completo. Los errores de un campo van en el campo. */
export function FormMessage({
  tono = "error",
  children,
}: {
  tono?: "error" | "ok" | "info";
  children?: ReactNode;
}) {
  if (!children) return null;
  return (
    <p
      role={tono === "error" ? "alert" : "status"}
      className={cx(
        "rounded-input border-l-4 bg-surface px-3 py-2",
        tono === "error" && "border-danger text-danger",
        tono === "ok" && "border-collar-verde",
        tono === "info" && "border-field",
      )}
    >
      {children}
    </p>
  );
}

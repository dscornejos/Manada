import Link from "next/link";
import type { ReactNode } from "react";
import { Icono } from "./Icono";

/**
 * Título de la pantalla. Las secciones de la barra inferior lo llevan grande;
 * con `volver`, es una barra fija arriba con su flecha.
 */
export function PageHeader({
  title,
  action,
  volver,
}: {
  title: ReactNode;
  action?: ReactNode;
  /** `texto` es lo que oye quien usa lector de pantalla: "Volver a Ajustes". */
  volver?: { href: string; texto: string };
}) {
  if (!volver) {
    return (
      <header className="mb-4 flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="min-w-0">{title}</h1>
        {action}
      </header>
    );
  }
  return (
    <header className="sticky top-0 z-10 -mx-4 -mt-(--arriba) mb-3 bg-ground px-1 pt-[env(safe-area-inset-top)] lg:pt-6">
      {/* Con letra grande, el botón baja a otra línea en vez de tapar el título. */}
      <div className="flex min-h-14 flex-wrap items-center gap-x-1 pb-1">
        <Link
          href={volver.href}
          aria-label={volver.texto}
          className="flex size-12 shrink-0 items-center justify-center rounded-full active:bg-ink/10"
        >
          <Icono nombre="atras" />
        </Link>
        <h1 className="line-clamp-2 min-w-0 flex-[1_1_min(7rem,60%)] text-xl break-words">{title}</h1>
        {action && <div className="ml-auto max-w-full pr-3 pl-3">{action}</div>}
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { List, FilaEnlace } from "./Card";
import { cx } from "./cx";
import { Icono, type NombreIcono } from "./Icono";
import { Sheet } from "./Sheet";

const SECCIONES: { href: string; texto: string; icono: NombreIcono }[] = [
  { href: "/hoy", texto: "Hoy", icono: "hoy" },
  { href: "/mascotas", texto: "Mascotas", icono: "mascotas" },
  { href: "/gastos", texto: "Gastos", icono: "gastos" },
  { href: "/ajustes", texto: "Ajustes", icono: "ajustes" },
];

/** Rutas que se abren desde una sección, aunque no empiecen igual. */
const TAMBIEN: Record<string, string[]> = { "/hoy": ["/cuidados"] };

/** Al escribir, el pie de la pantalla es del botón de guardar. */
const FORMULARIO = /\/(nuevo|nueva|editar|plantillas|rutina)$|^\/gastos\/.|\/(salud|peso|sintomas)\/./;

/** Barra inferior en celulares y tablets; columna lateral en escritorio. */
export function BottomNav({ puedeAnotar }: { puedeAnotar: boolean }) {
  const pathname = usePathname();
  const [abierta, setAbierta] = useState(false);
  const cerrar = () => setAbierta(false);
  const enFormulario = FORMULARIO.test(pathname);

  return (
    <>
      {/* Reserva el alto de la barra para que no tape lo último de la pantalla. */}
      {!enFormulario && (
        <div aria-hidden="true" className="h-[calc(--spacing(20)+env(safe-area-inset-bottom))] lg:hidden" />
      )}
      <nav
        aria-label="Secciones"
        className={cx(
          "fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] select-none lg:inset-y-0 lg:right-auto lg:block lg:w-56 lg:border-t-0 lg:border-r lg:p-3",
          enFormulario && "hidden",
        )}
      >
        <ul className="mx-auto flex max-w-[40rem] items-center lg:flex-col lg:items-stretch lg:gap-1">
          {/* Con letra muy grande, el rótulo no pasa del ancho de su botón. */}
          {SECCIONES.map(({ href, texto, icono }) => {
            const activa = [href, ...(TAMBIEN[href] ?? [])].some(
              (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
            );
            return (
              <li key={href} className={cx("min-w-0 flex-1 lg:order-1 lg:flex-none", ORDEN[href])}>
                <Link
                  href={href}
                  aria-current={activa ? "page" : undefined}
                  className={cx(
                    "flex min-h-16 flex-col items-center justify-center gap-0.5 text-[min(var(--text-xs),4vw)] -outline-offset-3 lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-button lg:px-3 lg:text-base",
                    activa ? "font-bold text-ink lg:bg-ground" : "text-muted",
                  )}
                >
                  <span
                    className={cx(
                      "flex h-8 w-14 max-w-full items-center justify-center rounded-full transition-colors lg:h-auto lg:w-auto",
                      activa && "bg-line lg:bg-transparent",
                    )}
                  >
                    <Icono nombre={icono} grosor={activa ? 2.5 : 1.75} />
                  </span>
                  {texto}
                </Link>
              </li>
            );
          })}
          {puedeAnotar && (
            <li className="order-2 flex flex-1 justify-center lg:order-first lg:mb-2 lg:flex-none">
              <button
                type="button"
                aria-label="Anotar"
                aria-haspopup="dialog"
                onClick={() => setAbierta(true)}
                className="flex size-14 max-w-full cursor-pointer items-center justify-center rounded-full bg-primary text-on-primary transition-transform active:scale-95 lg:h-12 lg:w-full lg:gap-2 lg:rounded-button"
              >
                <Icono nombre="mas" className="size-7 lg:size-5" />
                <span aria-hidden="true" className="hidden font-semibold lg:inline">
                  Anotar
                </span>
              </button>
            </li>
          )}
        </ul>
      </nav>

      {puedeAnotar && (
        <Sheet open={abierta} onClose={cerrar} title="¿Qué quieres anotar?">
          <List className="-mx-4">
            <FilaEnlace
              href="/cuidados/nuevo"
              onClick={cerrar}
              title="Un cuidado"
              detail="Vacuna, medicina, baño o lo que toque"
            />
            <FilaEnlace
              href="/sintomas/nuevo"
              onClick={cerrar}
              title="Un síntoma"
              detail="Vomitó, no comió o algo que te preocupa"
            />
            <FilaEnlace
              href="/gastos#anotar"
              onClick={cerrar}
              title="Un gasto"
              detail="Cuánto fue y quién lo pagó"
            />
            <FilaEnlace
              href="/mascotas/nueva"
              onClick={cerrar}
              title="Una mascota"
              detail="Su perfil, su salud y su peso"
            />
          </List>
        </Sheet>
      )}
    </>
  );
}

/** El botón de anotar va al centro: dos secciones a cada lado. */
const ORDEN: Record<string, string> = {
  "/hoy": "order-1",
  "/mascotas": "order-1",
  "/gastos": "order-3",
  "/ajustes": "order-3",
};

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "./cx";

const SECCIONES: { href: string; texto: string; icono: ReactNode }[] = [
  {
    href: "/hoy",
    texto: "Hoy",
    icono: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12.5 3 3 5-6" />
      </>
    ),
  },
  {
    href: "/calendario",
    texto: "Calendario",
    icono: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </>
    ),
  },
  {
    href: "/mascotas",
    texto: "Mascotas",
    icono: (
      <>
        <path d="M4 6q8 6 16 0" />
        <circle cx="12" cy="15.5" r="5" />
      </>
    ),
  },
  {
    href: "/gastos",
    texto: "Gastos",
    icono: (
      <>
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path d="M3 10.5h18M7 15h4" />
      </>
    ),
  },
  {
    href: "/ajustes",
    texto: "Ajustes",
    icono: (
      <>
        <path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
        <circle cx="16" cy="8" r="2.5" />
        <circle cx="8" cy="16" r="2.5" />
      </>
    ),
  },
];

/** Barra inferior en celulares y tablets; columna lateral en escritorio. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:inset-y-0 lg:right-auto lg:w-56 lg:border-t-0 lg:border-r lg:p-3"
    >
      <ul className="mx-auto flex max-w-[40rem] lg:flex-col lg:gap-1">
        {SECCIONES.map(({ href, texto, icono }) => {
          const activa = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="min-w-0 flex-1 lg:flex-none">
              <Link
                href={href}
                aria-current={activa ? "page" : undefined}
                className={cx(
                  "flex min-h-16 flex-col items-center justify-center gap-1 text-xs lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-button lg:px-3 lg:text-base",
                  activa ? "font-bold text-ink lg:bg-ground" : "text-muted",
                )}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={activa ? 2.5 : 1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-6"
                >
                  {icono}
                </svg>
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

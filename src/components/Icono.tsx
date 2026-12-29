import type { ReactNode } from "react";

const TRAZOS = {
  atras: <path d="m14.5 5-7 7 7 7" />,
  adelante: <path d="m9.5 5 7 7-7 7" />,
  mas: <path d="M12 5v14M5 12h14" />,
  cerrar: <path d="m6 6 12 12M18 6 6 18" />,
  listo: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  editar: <path d="m4 20 1-4.5L16 4.5l3.5 3.5L8.5 19 4 20Z" />,
  hoy: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  mascotas: (
    <>
      <path d="M4 6q8 6 16 0" />
      <circle cx="12" cy="15.5" r="5" />
    </>
  ),
  gastos: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M3 10.5h18M7 15h4" />
    </>
  ),
  ajustes: (
    <>
      <path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
      <circle cx="16" cy="8" r="2.5" />
      <circle cx="8" cy="16" r="2.5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type NombreIcono = keyof typeof TRAZOS;

/** Dibujo de apoyo: quien lo usa pone el texto o el `aria-label`. */
export function Icono({
  nombre,
  grosor = 2,
  className = "size-6",
}: {
  nombre: NombreIcono;
  grosor?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {TRAZOS[nombre]}
    </svg>
  );
}

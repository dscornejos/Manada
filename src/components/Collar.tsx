import { useId } from "react";
import { cx } from "./cx";

export const COLORES_COLLAR = ["rojo", "azul", "mostaza", "verde", "morado", "naranja"] as const;

export type CollarColor = (typeof COLORES_COLLAR)[number];

// Clases completas para que Tailwind las encuentre.
const FONDO: Record<CollarColor, string> = {
  rojo: "bg-collar-rojo",
  azul: "bg-collar-azul",
  mostaza: "bg-collar-mostaza",
  verde: "bg-collar-verde",
  morado: "bg-collar-morado",
  naranja: "bg-collar-naranja",
};

const TRAZO: Record<CollarColor, string> = {
  rojo: "text-collar-rojo",
  azul: "text-collar-azul",
  mostaza: "text-collar-mostaza",
  verde: "text-collar-verde",
  morado: "text-collar-morado",
  naranja: "text-collar-naranja",
};

const SOBRE: Record<CollarColor, string> = {
  rojo: "text-on-rojo",
  azul: "text-on-azul",
  mostaza: "text-on-mostaza",
  verde: "text-on-verde",
  morado: "text-on-morado",
  naranja: "text-on-naranja",
};

function inicial(nombre: string) {
  return Array.from(nombre.trim())[0]?.toLocaleUpperCase("es-PE") ?? "?";
}

/** La chapita redonda: foto de la mascota o, si no hay, su inicial. */
function Chapita({
  nombre,
  color,
  fotoUrl,
  className,
}: {
  nombre: string;
  color: CollarColor;
  fotoUrl?: string | null;
  className: string;
}) {
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-surface font-heading font-bold",
        FONDO[color],
        SOBRE[color],
        className,
      )}
    >
      {fotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- fotos privadas con URL firmada
        <img src={fotoUrl} alt="" className="size-full object-cover" />
      ) : (
        inicial(nombre)
      )}
    </span>
  );
}

const TAMANOS = {
  sm: { caja: "w-10", chapita: "size-7 text-sm" },
  md: { caja: "w-14", chapita: "size-10 text-lg" },
  lg: { caja: "w-28", chapita: "size-20 text-4xl" },
};

/**
 * Collar compacto para filas, listas y calendarios.
 * Lleva el nombre de la mascota como texto alternativo.
 */
export function Collar({
  nombre,
  color,
  fotoUrl,
  size = "md",
}: {
  nombre: string;
  color: CollarColor;
  fotoUrl?: string | null;
  size?: keyof typeof TAMANOS;
}) {
  const id = useId();
  const t = TAMANOS[size];

  return (
    <span
      role="img"
      aria-labelledby={id}
      className={cx("inline-flex shrink-0 flex-col items-center", t.caja)}
    >
      <span id={id} className="sr-only">
        {nombre}, collar {color}
      </span>
      <svg viewBox="0 0 56 22" aria-hidden="true" className={cx("w-full", TRAZO[color])}>
        <path
          d="M6 6 Q28 19 50 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <circle cx="28" cy="17" r="3.5" fill="none" stroke="#14302c" strokeWidth="2" />
      </svg>
      <span aria-hidden="true" className="-mt-0.5">
        <Chapita nombre={nombre} color={color} fotoUrl={fotoUrl} className={t.chapita} />
      </span>
    </span>
  );
}

/**
 * Encabezado de una mascota: la banda gruesa de su collar, con la chapita
 * colgando, y su nombre al lado.
 */
export function CollarHeader({
  nombre,
  color,
  fotoUrl,
  as: Titulo = "h2",
}: {
  nombre: string;
  color: CollarColor;
  fotoUrl?: string | null;
  as?: "h2" | "h3";
}) {
  return (
    <div>
      <div aria-hidden="true" className={cx("h-4 rounded-full", FONDO[color])} />
      <div className="flex items-start gap-3 px-4">
        <span aria-hidden="true" className="flex flex-col items-center">
          <span className="-mt-1.5 size-3 rounded-full border-2 border-ink" />
          <span className="-mt-0.5">
            <Chapita nombre={nombre} color={color} fotoUrl={fotoUrl} className="size-11 text-xl" />
          </span>
        </span>
        <Titulo className="pt-2">{nombre}</Titulo>
      </div>
    </div>
  );
}

import Link from "next/link";
import { AlTocar } from "@/components/AlTocar";
import { cx } from "@/components/cx";
import { Icono } from "@/components/Icono";
import { formatFecha, sumarDias } from "@/lib/fechas";
import { Collares, resumenDelDia } from "./Calendario";
import type { Contexto, Evento } from "./datos";
import { enlaceHoy, type FiltrosCalendario } from "./enlaces";
import { agrupar } from "./mes";

/** Los siete días alrededor del elegido, para cambiar de día con un toque. */
export function Semana({
  ctx,
  dias,
  eventos,
  filtros,
}: {
  ctx: Contexto;
  dias: string[];
  eventos: Evento[];
  filtros: FiltrosCalendario & { dia: string };
}) {
  const porDia = agrupar(eventos, (e) => e.due_on);
  const flecha =
    "flex min-h-16 w-8 shrink-0 items-center justify-center rounded-input text-muted active:bg-ground";

  return (
    <nav aria-label="Días de la semana" className="flex items-center rounded-list bg-surface py-2">
      <Link
        href={enlaceHoy(filtros, { dia: sumarDias(filtros.dia, -7) })}
        scroll={false}
        prefetch={false}
        aria-label="Semana anterior"
        className={flecha}
      >
        <AlTocar><Icono nombre="atras" className="size-5" /></AlTocar>
      </Link>
      <ul className="grid min-w-0 flex-1 grid-cols-7">
        {dias.map((fecha) => {
          const suyos = porDia.get(fecha) ?? [];
          const elegido = fecha === filtros.dia;
          const esHoy = fecha === ctx.hoy;
          return (
            <li key={fecha}>
              <Link
                href={enlaceHoy(filtros, { dia: esHoy ? null : fecha })}
                scroll={false}
                prefetch={false}
                aria-current={elegido ? "date" : undefined}
                aria-label={`${formatFecha(fecha, { weekday: "long", day: "numeric", month: "long" })}${esHoy ? ", hoy" : ""}: ${resumenDelDia(suyos)}`}
                className="flex min-h-18 flex-col items-center gap-1 rounded-input pt-1 text-[min(var(--text-base),5vw)] tabular-nums active:bg-ground"
              >
                <AlTocar className="flex flex-col items-center gap-1">
                  <span className={cx("text-[min(var(--text-xs),3.75vw)]", esHoy ? "font-bold" : "text-muted")}>
                    {esHoy ? "hoy" : formatFecha(fecha, { weekday: "short" }).slice(0, 3)}
                  </span>
                  <span
                    className={cx(
                      "flex size-8 max-w-full items-center justify-center rounded-full",
                      elegido ? "bg-ink font-bold text-on-primary" : esHoy && "border-2 border-ink font-bold",
                    )}
                  >
                    {Number(fecha.slice(8))}
                  </span>
                </AlTocar>
                <Collares eventos={suyos} ctx={ctx} />
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href={enlaceHoy(filtros, { dia: sumarDias(filtros.dia, 7) })}
        scroll={false}
        prefetch={false}
        aria-label="Semana siguiente"
        className={flecha}
      >
        <AlTocar><Icono nombre="adelante" className="size-5" /></AlTocar>
      </Link>
    </nav>
  );
}

import Link from "next/link";
import type { CollarColor } from "@/components/Collar";
import { AlTocar } from "@/components/AlTocar";
import { cx } from "@/components/cx";
import { Icono } from "@/components/Icono";
import { formatFecha, sumarDias } from "@/lib/fechas";
import { agrupar, porFechaYHora, semanasDelMes, sumarMeses } from "./mes";
import type { Contexto, Evento } from "./datos";
import { enlaceHoy, type FiltrosCalendario } from "./enlaces";
import { mayuscula } from "./textos";

const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const COLLARES_POR_DIA = 3;
/** La base crea lo que se repite con esta anticipación. */
const HORIZONTE = 60;

const PENDIENTE: Record<CollarColor, string> = {
  rojo: "border-collar-rojo bg-collar-rojo",
  azul: "border-collar-azul bg-collar-azul",
  mostaza: "border-collar-mostaza bg-collar-mostaza",
  verde: "border-collar-verde bg-collar-verde",
  morado: "border-collar-morado bg-collar-morado",
  naranja: "border-collar-naranja bg-collar-naranja",
};
const LISTO: Record<CollarColor, string> = {
  rojo: "border-collar-rojo",
  azul: "border-collar-azul",
  mostaza: "border-collar-mostaza",
  verde: "border-collar-verde",
  morado: "border-collar-morado",
  naranja: "border-collar-naranja",
};

/** Una banda por mascota: llena si falta algo, solo el borde si ya está todo. */
export function Collares({ eventos, ctx }: { eventos: Evento[]; ctx: Contexto }) {
  const porMascota = agrupar(eventos, (e) => e.pet_id);
  const presentes = ctx.mascotas.filter((m) => porMascota.has(m.id));
  const visibles =
    presentes.length > COLLARES_POR_DIA ? presentes.slice(0, COLLARES_POR_DIA - 1) : presentes;
  return (
    <span aria-hidden="true" className="flex w-full flex-col items-center gap-0.5">
      {visibles.map((m) => {
        const falta = porMascota.get(m.id)!.some((e) => e.status === "pending");
        return (
          <span
            key={m.id}
            className={cx("h-2 w-4/5 rounded-full border-2", (falta ? PENDIENTE : LISTO)[m.color])}
          />
        );
      })}
      {visibles.length < presentes.length && (
        <span className="text-xs leading-none">+{presentes.length - visibles.length}</span>
      )}
    </span>
  );
}

export function resumenDelDia(eventos: Evento[]) {
  if (!eventos.length) return "sin cuidados";
  const faltan = eventos.filter((e) => e.status === "pending").length;
  const total = eventos.length === 1 ? "1 cuidado" : `${eventos.length} cuidados`;
  return `${total}, ${faltan === 0 ? "todo listo" : faltan === 1 ? "1 pendiente" : `${faltan} pendientes`}`;
}

export function Calendario({
  ctx,
  eventos,
  filtros,
}: {
  ctx: Contexto;
  eventos: Evento[];
  filtros: FiltrosCalendario & { mes: string };
}) {
  const { mes, dia } = filtros;
  const porDia = agrupar([...eventos].sort(porFechaYHora), (e) => e.due_on);
  const semanas = semanasDelMes(mes);
  const nombreMes = mayuscula(`${formatFecha(`${mes}-01`, { month: "long" })} ${mes.slice(0, 4)}`);
  const flecha =
    "flex size-11 items-center justify-center rounded-full active:bg-ground lg:hover:bg-ground";

  return (
    <div className="flex flex-col gap-3">
      <section aria-labelledby="mes" className="rounded-list bg-surface p-2">
        <div className="flex items-center justify-between gap-2 pb-1">
          <Link
            href={enlaceHoy(filtros, { mes: sumarMeses(mes, -1), dia: null })}
            scroll={false}
            prefetch={false}
            aria-label="Mes anterior"
            className={flecha}
          >
            <AlTocar><Icono nombre="atras" /></AlTocar>
          </Link>
          <h2 id="mes" aria-live="polite" className="text-center">
            {nombreMes}
          </h2>
          <Link
            href={enlaceHoy(filtros, { mes: sumarMeses(mes, 1), dia: null })}
            scroll={false}
            prefetch={false}
            aria-label="Mes siguiente"
            className={flecha}
          >
            <AlTocar><Icono nombre="adelante" /></AlTocar>
          </Link>
        </div>
        <table className="w-full table-fixed border-separate border-spacing-0.5">
          <caption className="sr-only">{nombreMes}. Elige un día para ver o agregar cuidados.</caption>
          <thead>
            <tr>
              {DIAS.map((nombre) => (
                <th key={nombre} scope="col" abbr={nombre} className="pb-1 text-[min(var(--text-sm),3.75vw)] font-normal text-muted">
                  {nombre.slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {semanas.map((semana) => (
              <tr key={semana[0]}>
                {semana.map((fecha) => {
                  if (!fecha.startsWith(mes)) return <td key={fecha} />;
                  const suyos = porDia.get(fecha) ?? [];
                  const elegido = fecha === dia;
                  const esHoy = fecha === ctx.hoy;
                  return (
                    <td key={fecha} className="p-0">
                      <Link
                        href={enlaceHoy(filtros, { dia: fecha })}
                        scroll={false}
                        prefetch={false}
                        aria-current={elegido ? "true" : undefined}
                        aria-label={`${formatFecha(fecha, { weekday: "long", day: "numeric", month: "long" })}${esHoy ? ", hoy" : ""}: ${resumenDelDia(suyos)}`}
                        className={cx(
                          "flex min-h-14 flex-col items-center gap-1 rounded-input border-2 pt-1 pb-1.5 text-[min(var(--text-base),5vw)] tabular-nums",
                          elegido ? "border-ink" : "border-transparent hover:bg-ground",
                        )}
                      >
                        <span
                          className={cx(
                            "flex min-w-6 justify-center rounded-full px-1",
                            esHoy && "bg-ink font-bold text-on-primary",
                          )}
                        >
                          <AlTocar>{Number(fecha.slice(8))}</AlTocar>
                        </span>
                        <Collares eventos={suyos} ctx={ctx} />
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-2 pt-1 pb-1 text-sm text-muted">
          Cada banda es el collar de una mascota: llena si falta algo, vacía si todo está listo.
        </p>
      </section>

      {semanas.at(-1)![0] > sumarDias(ctx.hoy, HORIZONTE) && (
        <p className="text-muted">
          Lo que se repite seguido aparece unos dos meses antes. Es posible que aquí falten fechas.
        </p>
      )}
    </div>
  );
}

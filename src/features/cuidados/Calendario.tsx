import Link from "next/link";
import { List } from "@/components/Card";
import type { CollarColor } from "@/components/Collar";
import { cx } from "@/components/cx";
import { formatFecha, sumarDias } from "@/lib/fechas";
import { agrupar, porFechaYHora, semanasDelMes, sumarMeses } from "./mes";
import type { Contexto, Evento } from "./datos";
import { FilaEvento } from "./FilaEvento";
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

export type FiltrosCalendario = { mes: string; dia: string | null; mascota: string; persona: string };

function enlace(filtros: FiltrosCalendario, cambios: Partial<FiltrosCalendario>) {
  const { mes, dia, mascota, persona } = { ...filtros, ...cambios };
  const query = new URLSearchParams({ mes });
  if (dia) query.set("dia", dia);
  if (mascota) query.set("mascota", mascota);
  if (persona !== "todas") query.set("persona", persona);
  return `/calendario?${query}`;
}

/** Una banda por mascota: llena si falta algo, solo el borde si ya está todo. */
function Collares({ eventos, ctx }: { eventos: Evento[]; ctx: Contexto }) {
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

function resumenDelDia(eventos: Evento[]) {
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
  filtros: FiltrosCalendario;
}) {
  const { mes, dia } = filtros;
  const porDia = agrupar([...eventos].sort(porFechaYHora), (e) => e.due_on);
  const semanas = semanasDelMes(mes);
  const nombreMes = mayuscula(`${formatFecha(`${mes}-01`, { month: "long" })} ${mes.slice(0, 4)}`);
  const flecha =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-button px-2 underline underline-offset-4 hover:bg-ink/5";
  const delDia = dia ? (porDia.get(dia) ?? []) : [];

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="mes" className="rounded-list bg-surface p-2">
        <div className="flex items-center justify-between gap-2 pb-1">
          <Link
            href={enlace(filtros, { mes: sumarMeses(mes, -1), dia: null })}
            scroll={false}
            aria-label="Mes anterior"
            className={flecha}
          >
            Anterior
          </Link>
          <h2 id="mes" aria-live="polite" className="text-center">
            {nombreMes}
          </h2>
          <Link
            href={enlace(filtros, { mes: sumarMeses(mes, 1), dia: null })}
            scroll={false}
            aria-label="Mes siguiente"
            className={flecha}
          >
            Siguiente
          </Link>
        </div>
        <table className="w-full table-fixed border-separate border-spacing-0.5">
          <caption className="sr-only">{nombreMes}. Elige un día para ver sus cuidados.</caption>
          <thead>
            <tr>
              {DIAS.map((nombre) => (
                <th key={nombre} scope="col" abbr={nombre} className="pb-1 text-sm font-normal text-muted">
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
                        href={enlace(filtros, { dia: fecha })}
                        scroll={false}
                        aria-current={elegido ? "true" : undefined}
                        aria-label={`${formatFecha(fecha, { weekday: "long", day: "numeric", month: "long" })}${esHoy ? ", hoy" : ""}: ${resumenDelDia(suyos)}`}
                        className={cx(
                          "flex min-h-14 flex-col items-center gap-1 rounded-input border-2 pt-1 pb-1.5 tabular-nums",
                          elegido ? "border-ink" : "border-transparent hover:bg-ground",
                        )}
                      >
                        <span
                          className={cx(
                            "flex min-w-6 justify-center rounded-full px-1",
                            esHoy && "bg-ink font-bold text-on-primary",
                          )}
                        >
                          {Number(fecha.slice(8))}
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

      <section aria-labelledby="dia-elegido">
        <h2 id="dia-elegido" className="mb-2">
          {dia
            ? mayuscula(formatFecha(dia, { weekday: "long", day: "numeric", month: "long" }).replace(",", ""))
            : "Ningún día elegido"}
        </h2>
        {delDia.length > 0 ? (
          <List>
            {delDia.map((e) => (
              <FilaEvento key={e.id} evento={e} ctx={ctx} conCollar />
            ))}
          </List>
        ) : (
          <p className="text-muted">
            {dia
              ? "No hay cuidados este día."
              : eventos.length
                ? "Elige un día del mes para ver sus cuidados."
                : "No hay cuidados este mes con estos filtros."}
          </p>
        )}
      </section>
    </div>
  );
}

import Link from "next/link";
import { ListRow } from "@/components/Card";
import { Collar } from "@/components/Collar";
import { cx } from "@/components/cx";
import { Icono } from "@/components/Icono";
import { puedeEditar, type Contexto, type Evento, type Mascota } from "./datos";
import { Marca } from "./Marca";
import { aLas, cuando, detalleConFecha, detalleEvento, mayuscula } from "./textos";

/** Deshacer es de quien lo marcó o de un dueño. */
export function puedeCambiar(evento: Evento, mascota: Mascota, yo: string) {
  if (evento.status === "pending") return puedeEditar(mascota);
  return mascota.rol === "owner" || (puedeEditar(mascota) && evento.done_by === yo);
}

/** Quién lo marcó, si no fue la persona que mira. */
export function marcadoPorOtro(evento: Evento, ctx: Contexto) {
  return evento.status !== "pending" && evento.done_by !== ctx.yo ? detalleEvento(evento, ctx) : null;
}

export function FilaEvento({
  evento,
  ctx,
  conFecha = false,
  fechaComoTitulo = false,
  deOtroDia = false,
}: {
  evento: Evento;
  ctx: Contexto;
  conFecha?: boolean;
  /** Para la página de un plan, donde el nombre se repetiría en cada fila. */
  fechaComoTitulo?: boolean;
  /** Se marcó hoy, pero era de antes: sin decirlo, parecería lo de hoy. */
  deOtroDia?: boolean;
}) {
  const mascota = ctx.mascotas.find((m) => m.id === evento.pet_id);
  if (!mascota) return null;

  const pendiente = evento.status === "pending";
  const cambia = puedeCambiar(evento, mascota, ctx.yo);
  // Lo de otro día se marca desde su pantalla: un toque de más daría por hecha la pastilla de mañana.
  const esFuturo = pendiente && evento.due_on > ctx.hoy;
  const fecha = `${mayuscula(cuando(evento.due_on, ctx.hoy))}${evento.due_time ? ` ${aLas(evento.due_time)}` : ""}`;

  return (
    <ListRow
      leading={
        esFuturo ? (
          conFecha && <Collar {...mascota} size="sm" />
        ) : (
          // Solo el botón tapa el enlace de la fila.
          <span className={cx("-ml-1.5 shrink-0", cambia && "relative z-1")}>
            <Marca
              id={evento.id}
              estado={evento.status}
              nombre={`${evento.plan.title} de ${mascota.nombre}`}
              puedeCambiar={cambia}
              deOtro={marcadoPorOtro(evento, ctx)}
            />
          </span>
        )
      }
      title={
        <Link
          href={`/cuidados/evento/${evento.id}`}
          className="break-words -outline-offset-3 after:absolute after:inset-0 lg:hover:underline"
        >
          {fechaComoTitulo ? fecha : evento.plan.title}
        </Link>
      }
      detail={
        fechaComoTitulo
          ? detalleEvento(pendiente ? { ...evento, due_time: null } : evento, ctx)
          : deOtroDia
            ? `Tocaba ${cuando(evento.due_on, ctx.hoy)}. ${detalleEvento(evento, ctx)}`
            : (conFecha ? detalleConFecha : detalleEvento)(evento, ctx)
      }
      trailing={<Icono nombre="adelante" className="size-5 text-muted" />}
    />
  );
}

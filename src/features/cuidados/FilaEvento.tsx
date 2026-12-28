import Link from "next/link";
import { ListRow } from "@/components/Card";
import { Collar } from "@/components/Collar";
import { Icono } from "@/components/Icono";
import { puedeEditar, type Contexto, type Evento, type Mascota } from "./datos";
import { Marca } from "./Marca";
import { aLas, cuando, detalleConFecha, detalleEvento, mayuscula } from "./textos";

/** Deshacer es de quien lo marcó o de un dueño. */
export function puedeCambiar(evento: Evento, mascota: Mascota, yo: string) {
  if (evento.status === "pending") return puedeEditar(mascota);
  return mascota.rol === "owner" || (puedeEditar(mascota) && evento.done_by === yo);
}

export function FilaEvento({
  evento,
  ctx,
  conFecha = false,
  fechaComoTitulo = false,
}: {
  evento: Evento;
  ctx: Contexto;
  conFecha?: boolean;
  /** Para la página de un plan, donde el nombre se repetiría en cada fila. */
  fechaComoTitulo?: boolean;
}) {
  const mascota = ctx.mascotas.find((m) => m.id === evento.pet_id);
  if (!mascota) return null;

  const pendiente = evento.status === "pending";
  // Lo de otro día se marca desde su pantalla: un toque de más daría por hecha la pastilla de mañana.
  const esFuturo = pendiente && evento.due_on > ctx.hoy;
  const fecha = `${mayuscula(cuando(evento.due_on, ctx.hoy))}${evento.due_time ? ` ${aLas(evento.due_time)}` : ""}`;

  return (
    <ListRow
      leading={
        esFuturo ? (
          conFecha && <Collar {...mascota} size="sm" />
        ) : (
          <span className="relative z-1 -ml-1.5 shrink-0">
            <Marca
              id={evento.id}
              estado={evento.status}
              nombre={`${evento.plan.title} de ${mascota.nombre}`}
              puedeCambiar={puedeCambiar(evento, mascota, ctx.yo)}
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
          : (conFecha ? detalleConFecha : detalleEvento)(evento, ctx)
      }
      trailing={<Icono nombre="adelante" className="size-5 text-muted" />}
    />
  );
}

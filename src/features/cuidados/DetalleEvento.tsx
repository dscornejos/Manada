import { TarjetaMascota } from "@/components/Collar";
import type { Contexto, Evento, Mascota } from "./datos";
import { Dato } from "./Piezas";
import { aLas, cuando, detalleEvento, mayuscula } from "./textos";

export function DetalleEvento({
  ctx,
  evento,
  mascota,
  notaDelPlan,
}: {
  ctx: Contexto;
  evento: Evento;
  mascota: Mascota;
  notaDelPlan: string | null;
}) {
  const atrasado = evento.status === "pending" && evento.due_on < ctx.hoy;
  return (
    <TarjetaMascota {...mascota}>
      <dl className="mt-2 divide-y divide-line">
        <Dato nombre={atrasado ? "Tocaba" : "Fecha"}>
          {mayuscula(cuando(evento.due_on, ctx.hoy))}
          {evento.due_time && ` ${aLas(evento.due_time)}`}
        </Dato>
        <Dato nombre="Estado">
          {evento.status === "pending"
            ? evento.assigned_to
              ? detalleEvento({ ...evento, due_time: null }, ctx)
              : "Pendiente. Puede hacerlo cualquiera"
            : detalleEvento(evento, ctx)}
        </Dato>
        {evento.note && <Dato nombre="Nota de esta vez">{evento.note}</Dato>}
        {notaDelPlan && <Dato nombre="Nota del cuidado">{notaDelPlan}</Dato>}
      </dl>
    </TarjetaMascota>
  );
}

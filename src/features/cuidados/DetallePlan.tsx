import { FilaEnlace, List } from "@/components/Card";
import { TarjetaMascota } from "@/components/Collar";
import { FormMessage } from "@/components/FormMessage";
import { formatFecha } from "@/lib/fechas";
import { AccionesPlan } from "./AccionesPlan";
import { LIMITE_HISTORIAL, puedeEditar, type Contexto, type Evento, type Mascota, type Plan } from "./datos";
import { Compartir } from "./Compartir";
import { FilaEvento } from "./FilaEvento";
import { Dato } from "./Piezas";
import { ETIQUETA_TIPO } from "./plantillas";
import { describirAvisos, describirRegla, mayuscula, mensajeDePlan, nombrar } from "./textos";

function Veces({ id, titulo, eventos, ctx }: { id: string; titulo: string; eventos: Evento[]; ctx: Contexto }) {
  if (!eventos.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2">
        {titulo}
      </h2>
      <List>
        {eventos.map((e) => (
          <FilaEvento key={e.id} evento={e} ctx={ctx} fechaComoTitulo />
        ))}
      </List>
    </section>
  );
}

export function DetallePlan({
  ctx,
  plan,
  mascota,
  atrasados,
  proximos,
  historial,
}: {
  ctx: Contexto;
  plan: Plan;
  mascota: Mascota;
  atrasados: Evento[];
  proximos: Evento[];
  historial: Evento[];
}) {
  const nada = !atrasados.length && !proximos.length && !historial.length;
  return (
    <div className="flex flex-col gap-8">
      <TarjetaMascota {...mascota}>
        <dl className="mt-2 divide-y divide-line">
          <Dato nombre="Tipo">{ETIQUETA_TIPO[plan.kind]}</Dato>
          <Dato nombre="Cuándo">{describirRegla(plan)}</Dato>
          <Dato nombre={plan.repeat_every ? "Primera fecha" : "Fecha"}>{formatFecha(plan.starts_on)}</Dato>
          {plan.ends_on && <Dato nombre="Última fecha">{formatFecha(plan.ends_on)}</Dato>}
          <Dato nombre="Quién se encarga">
            {plan.assigned_to ? mayuscula(nombrar(plan.assigned_to, ctx.yo, ctx.nombres)) : "Cualquiera"}
          </Dato>
          <Dato nombre="Avisos">{describirAvisos(plan.remind_days_before)}</Dato>
          {plan.note && <Dato nombre="Nota">{plan.note}</Dato>}
        </dl>
      </TarjetaMascota>

      {!plan.active && <FormMessage tono="info">Este cuidado está terminado.</FormMessage>}
      {puedeEditar(mascota) && (
        <AccionesPlan
          id={plan.id}
          titulo={plan.title}
          activo={plan.active}
          puedeBorrar={mascota.rol === "owner"}
        />
      )}

      {plan.active && (
        <List>
          <FilaEnlace
            href={`/cuidados/calendario?cuidado=${plan.id}`}
            title="Agregar a mi calendario"
            detail="Tu celular te avisa a la hora que toca"
          />
        </List>
      )}

      {plan.active && puedeEditar(mascota) && (
        <div className="flex flex-col items-start gap-2">
          <Compartir texto={mensajeDePlan(plan.title, mascota.nombre)} ruta={`/cuidados/${plan.id}/toca`}>
            Compartir enlace fijo
          </Compartir>
          <p className="text-sm text-muted">
            Siempre abre la vez que toca. Pégalo una sola vez en el grupo de la familia y fíjalo ahí.
          </p>
        </div>
      )}

      <Veces id="atrasadas" titulo="Atrasado" eventos={atrasados} ctx={ctx} />
      <Veces id="proximas" titulo="Próximas veces" eventos={proximos} ctx={ctx} />
      <Veces
        id="historial"
        titulo={historial.length < LIMITE_HISTORIAL ? "Historial" : `Últimas ${LIMITE_HISTORIAL} veces`}
        eventos={historial}
        ctx={ctx}
      />
      {nada && <p className="text-muted">Este cuidado no tiene fechas por hacer ni historial.</p>}
    </div>
  );
}

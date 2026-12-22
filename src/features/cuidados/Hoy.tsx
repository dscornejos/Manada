import Link from "next/link";
import { List } from "@/components/Card";
import { CollarHeader } from "@/components/Collar";
import { agrupar, porFechaYHora } from "./mes";
import type { Contexto, Evento } from "./datos";
import { FilaEvento } from "./FilaEvento";

/** Una medicina olvidada varios días no debe tapar lo demás. */
const ATRASADOS_POR_PLAN = 3;

function Atrasados({ eventos, ctx }: { eventos: Evento[]; ctx: Contexto }) {
  return (
    <section aria-labelledby="atrasado">
      <h2 id="atrasado" className="mb-2">
        Atrasado
      </h2>
      <List>
        {[...agrupar(eventos, (e) => e.plan_id)].map(([planId, suyos]) => {
          const visibles = suyos.length > ATRASADOS_POR_PLAN + 1 ? suyos.slice(0, ATRASADOS_POR_PLAN) : suyos;
          return [
            ...visibles.map((e) => <FilaEvento key={e.id} evento={e} ctx={ctx} conFecha conCollar />),
            visibles.length < suyos.length && (
              <li key={planId} className="px-4 py-1">
                <Link
                  href={`/cuidados/${planId}`}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  Ver las {suyos.length} veces atrasadas de {suyos[0].plan.title}
                </Link>
              </li>
            ),
          ];
        })}
      </List>
    </section>
  );
}

export function Hoy({
  ctx,
  atrasados,
  deHoy,
  proximos,
}: {
  ctx: Contexto;
  atrasados: Evento[];
  deHoy: Evento[];
  proximos: Evento[];
}) {
  const porMascota = agrupar([...deHoy].sort(porFechaYHora), (e) => e.pet_id);

  return (
    <div className="flex flex-col gap-8">
      {atrasados.length > 0 && <Atrasados eventos={atrasados} ctx={ctx} />}

      <section aria-labelledby="para-hoy">
        <h2 id="para-hoy" className="mb-3">
          Para hoy
        </h2>
        {deHoy.length === 0 && <p className="text-muted">Hoy no toca nada.</p>}
        <div className="flex flex-col gap-6">
          {ctx.mascotas.map((mascota) => {
            const suyos = porMascota.get(mascota.id);
            if (!suyos) return null;
            return (
              <div key={mascota.id}>
                <CollarHeader {...mascota} as="h3" />
                <List className="mt-2">
                  {suyos.map((e) => (
                    <FilaEvento key={e.id} evento={e} ctx={ctx} />
                  ))}
                </List>
              </div>
            );
          })}
        </div>
      </section>

      {proximos.length > 0 && (
        <section aria-labelledby="proximo">
          <h2 id="proximo" className="mb-2">
            En los próximos días
          </h2>
          <List>
            {/* Solo la siguiente vez de cada cuidado: lo diario llenaría la lista. */}
            {[...agrupar([...proximos].sort(porFechaYHora), (e) => e.plan_id).values()].map(([e]) => (
              <FilaEvento key={e.id} evento={e} ctx={ctx} conFecha conCollar />
            ))}
          </List>
        </section>
      )}
    </div>
  );
}

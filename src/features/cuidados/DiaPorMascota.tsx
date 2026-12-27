import Link from "next/link";
import type { ReactNode } from "react";
import { List } from "@/components/Card";
import { CollarHeader } from "@/components/Collar";
import { formatFecha } from "@/lib/fechas";
import { AgregarCuidado } from "./AgregarCuidado";
import { puedeEditar, type Contexto, type Evento, type Mascota } from "./datos";
import { FilaEvento } from "./FilaEvento";
import { agrupar, porFechaYHora } from "./mes";
import { mayuscula } from "./textos";

/** Una medicina olvidada varios días no debe tapar lo demás. */
const ATRASADOS_POR_PLAN = 3;

type Listas = {
  delDia: Evento[];
  /** Solo se reclaman y se anuncian al mirar hoy. */
  atrasados: Evento[];
  proximos: Evento[];
};

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="mb-1 px-4 text-sm font-semibold text-muted">{titulo}</h4>
      <List>{children}</List>
    </div>
  );
}

function Atrasados({ eventos, ctx }: { eventos: Evento[]; ctx: Contexto }) {
  return (
    <Grupo titulo="Atrasado">
      {[...agrupar(eventos, (e) => e.plan_id)].map(([planId, suyos]) => {
        const visibles = suyos.length > ATRASADOS_POR_PLAN + 1 ? suyos.slice(0, ATRASADOS_POR_PLAN) : suyos;
        return [
          ...visibles.map((e) => <FilaEvento key={e.id} evento={e} ctx={ctx} conFecha />),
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
    </Grupo>
  );
}

function SeccionMascota({
  ctx,
  mascota,
  dia,
  fecha,
  delDia,
  atrasados,
  proximos,
}: Listas & { ctx: Contexto; mascota: Mascota; dia: string; fecha: string }) {
  const esHoy = dia === ctx.hoy;
  return (
    <section aria-label={mascota.nombre} className="flex flex-col gap-3">
      <CollarHeader {...mascota} as="h3" />
      {atrasados.length > 0 && <Atrasados eventos={atrasados} ctx={ctx} />}
      {delDia.length > 0 ? (
        <Grupo titulo={esHoy ? "Para hoy" : "Para este día"}>
          {[...delDia].sort(porFechaYHora).map((e) => (
            <FilaEvento key={e.id} evento={e} ctx={ctx} />
          ))}
        </Grupo>
      ) : (
        <p className="px-4 text-muted">{esHoy ? "Hoy no toca nada." : "No hay cuidados este día."}</p>
      )}
      {puedeEditar(mascota) && (
        <AgregarCuidado mascota={{ id: mascota.id, nombre: mascota.nombre }} dia={dia} fecha={fecha} />
      )}
      {proximos.length > 0 && (
        <Grupo titulo="En los próximos días">
          {/* Solo la siguiente vez de cada cuidado: lo diario llenaría la lista. */}
          {[...agrupar([...proximos].sort(porFechaYHora), (e) => e.plan_id).values()].map(([e]) => (
            <FilaEvento key={e.id} evento={e} ctx={ctx} conFecha />
          ))}
        </Grupo>
      )}
    </section>
  );
}

/** El día elegido, mascota por mascota: qué toca y el botón para agregar algo ese día. */
export function DiaPorMascota({
  ctx,
  dia,
  ...listas
}: Listas & { ctx: Contexto; dia: string | null }) {
  if (!dia) return <p className="text-muted">Elige un día del mes para ver o agregar cuidados.</p>;

  const fecha = formatFecha(dia, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  const de = (lista: Evento[], mascota: Mascota) => lista.filter((e) => e.pet_id === mascota.id);

  return (
    <section aria-labelledby="dia-elegido">
      <div className="mb-4 flex min-h-11 items-center justify-between gap-3">
        <h2 id="dia-elegido">{dia === ctx.hoy ? `Hoy, ${fecha}` : mayuscula(fecha)}</h2>
        {dia !== ctx.hoy && (
          <Link
            href="/hoy"
            scroll={false}
            className="inline-flex min-h-11 shrink-0 items-center underline underline-offset-4"
          >
            Volver a hoy
          </Link>
        )}
      </div>
      <div className="flex flex-col gap-8">
        {ctx.mascotas.map((mascota) => (
          <SeccionMascota
            key={mascota.id}
            ctx={ctx}
            mascota={mascota}
            dia={dia}
            fecha={fecha}
            delDia={de(listas.delDia, mascota)}
            atrasados={de(listas.atrasados, mascota)}
            proximos={de(listas.proximos, mascota)}
          />
        ))}
      </div>
    </section>
  );
}

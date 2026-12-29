import Link from "next/link";
import type { ReactNode } from "react";
import { List } from "@/components/Card";
import { TarjetaMascota } from "@/components/Collar";
import { cx } from "@/components/cx";
import { formatFecha } from "@/lib/fechas";
import { AgregarCuidado } from "./AgregarCuidado";
import { seMarcaSola } from "./atrasados";
import { puedeEditar, type Contexto, type Evento, type Mascota } from "./datos";
import { FilaEvento } from "./FilaEvento";
import { MarcarVarios } from "./MarcarVarios";
import { agrupar, porFechaYHora } from "./mes";
import { aLas, cuando, mayuscula, nombrar } from "./textos";

/** Una medicina olvidada varios días no debe tapar lo demás. */
const ATRASADOS_POR_PLAN = 3;

type Listas = {
  delDia: Evento[];
  /** Solo se reclaman y se anuncian al mirar hoy. */
  atrasados: Evento[];
  proximos: Evento[];
  /** Filas con lo que le pasó a cada mascota estos días, por id. */
  sintomas: ReadonlyMap<string, ReactNode>;
  /** Se mira lo de una sola persona. */
  filtrado: boolean;
};

function Grupo({
  titulo,
  alerta = false,
  accion,
  children,
}: {
  titulo: string;
  alerta?: boolean;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cx("border-t border-line", accion ? "pt-1" : "pt-3")}>
      <div className="flex items-center justify-between gap-3 px-4">
        <h3 className={cx("text-sm", alerta ? "text-danger" : "text-muted")}>{titulo}</h3>
        {accion}
      </div>
      <List>{children}</List>
    </div>
  );
}

function Atrasados({ eventos, ctx, mascota }: { eventos: Evento[]; ctx: Contexto; mascota: Mascota }) {
  const juntables = eventos.filter((e) => !seMarcaSola(e.plan.kind)).length;
  return (
    <Grupo
      titulo="Atrasado"
      alerta
      accion={
        puedeEditar(mascota) &&
        juntables > 1 && (
          <MarcarVarios
            mascota={mascota.nombre}
            eventos={eventos.map(({ id, plan_id, due_on, due_time, assigned_to, plan }) => ({
              id,
              plan_id,
              due_on,
              due_time,
              plan,
              cuando: `${mayuscula(cuando(due_on, ctx.hoy))}${due_time ? ` ${aLas(due_time)}` : ""}`,
              responsable:
                assigned_to &&
                (assigned_to === ctx.yo ? "Te tocaba a ti" : `Le tocaba a ${nombrar(assigned_to, ctx.yo, ctx.nombres)}`),
            }))}
          />
        )
      }
    >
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
  sintomas,
  filtrado,
}: Omit<Listas, "proximos" | "sintomas"> & { ctx: Contexto; mascota: Mascota; dia: string; fecha: string; sintomas: ReactNode }) {
  const esHoy = dia === ctx.hoy;
  return (
    <section aria-label={mascota.nombre}>
      <TarjetaMascota {...mascota}>
        <div className="mt-2 flex flex-col">
          {atrasados.length > 0 && <Atrasados eventos={atrasados} ctx={ctx} mascota={mascota} />}
          {delDia.length > 0 ? (
            <Grupo titulo={esHoy ? "Para hoy" : "Para este día"}>
              {[...delDia].sort(porFechaYHora).map((e) => (
                <FilaEvento key={e.id} evento={e} ctx={ctx} deOtroDia={e.due_on !== dia} />
              ))}
            </Grupo>
          ) : (
            <p className="border-t border-line px-4 py-4 text-muted">
              {filtrado
                ? "Nada con este filtro."
                : esHoy
                  ? "Hoy no toca nada."
                  : "No hay cuidados este día."}
            </p>
          )}
          {sintomas && <Grupo titulo="Síntomas recientes">{sintomas}</Grupo>}
          {puedeEditar(mascota) && (
            <AgregarCuidado mascota={{ id: mascota.id, nombre: mascota.nombre }} dia={dia} fecha={fecha} />
          )}
        </div>
      </TarjetaMascota>
    </section>
  );
}

/** El día elegido, mascota por mascota: qué toca y el botón para agregar algo ese día. */
export function DiaPorMascota({ ctx, dia, ...listas }: Listas & { ctx: Contexto; dia: string | null }) {
  if (!dia) return <p className="text-muted">Elige un día del mes para ver o agregar cuidados.</p>;

  const fecha = formatFecha(dia, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  const de = (lista: Evento[], mascota: Mascota) => lista.filter((e) => e.pet_id === mascota.id);

  // Primero las que tienen algo, aunque ya esté hecho: así marcar no cambia el orden.
  const conAlgo = (m: Mascota) =>
    listas.sintomas.has(m.id) || [...listas.delDia, ...listas.atrasados].some((e) => e.pet_id === m.id);
  const mascotas = [...ctx.mascotas].sort((a, b) => Number(conAlgo(b)) - Number(conAlgo(a)));

  return (
    <div className="flex flex-col gap-4">
      {mascotas.map((mascota) => (
        <SeccionMascota
          key={mascota.id}
          ctx={ctx}
          mascota={mascota}
          dia={dia}
          fecha={fecha}
          delDia={de(listas.delDia, mascota)}
          atrasados={de(listas.atrasados, mascota)}
          sintomas={listas.sintomas.get(mascota.id)}
          filtrado={listas.filtrado}
        />
      ))}
      {listas.proximos.length > 0 && (
        <section aria-labelledby="proximos">
          <h2 id="proximos" className="mt-2 mb-2 px-4 text-base">
            En los próximos días
          </h2>
          <List>
            {/* Solo la siguiente vez de cada cuidado: lo diario llenaría la lista. */}
            {[...agrupar([...listas.proximos].sort(porFechaYHora), (e) => e.plan_id).values()].map(([e]) => (
              <FilaEvento key={e.id} evento={e} ctx={ctx} conFecha />
            ))}
          </List>
        </section>
      )}
    </div>
  );
}

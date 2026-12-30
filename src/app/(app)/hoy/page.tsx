import type { Metadata } from "next";
import Link from "next/link";
import { List, FilaEnlace } from "@/components/Card";
import { buttonClass } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { PedirAvisos } from "@/features/avisos/PedirAvisos";
import { Avisos } from "@/features/cuidados/Avisos";
import { Calendario } from "@/features/cuidados/Calendario";
import { leerContexto, leerContextoSinFotos, leerEventos, leerHoy, puedeEditar } from "@/features/cuidados/datos";
import { DiaPorMascota } from "@/features/cuidados/DiaPorMascota";
import { enlaceHoy, resumenDeHoy } from "@/features/cuidados/enlaces";
import { FiltroPersona } from "@/features/cuidados/FiltroPersona";
import { MandarPendientes } from "@/features/cuidados/MandarPendientes";
import { diaValido, mesValido, porFechaYHora, semanaDe, sumarMeses, tocaA } from "@/features/cuidados/mes";
import { pendientesPorMascota, tituloDePendientes } from "@/features/cuidados/pendientes";
import { Semana } from "@/features/cuidados/Semana";
import { aLas, cuando, mayuscula } from "@/features/cuidados/textos";
import { SinMascotas } from "@/features/cuidados/Vacios";
import { PrimerosPasos } from "@/features/mascotas/PrimerosPasos";
import { leerGuiaReciente } from "@/features/mascotas/primerosPasosDatos";
import { leerSintomasRecientes } from "@/features/sintomas/datos";
import { sintomasPorMascota } from "@/features/sintomas/SintomasRecientes";
import { formatFecha, sumarDias } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Hoy" };

/** Lo atrasado y lo del día, con la semana arriba. El mes se abre con `?mes=`. */
export default async function PaginaHoy({ searchParams }: PageProps<"/hoy">) {
  await requireUser();
  const [base, query] = await Promise.all([leerContextoSinFotos(), searchParams]);

  if (!base.mascotas.length) {
    return (
      <>
        <PageHeader title="Hoy" />
        <SinMascotas />
      </>
    );
  }

  const pedido = diaValido(query.dia);
  const mes = query.mes === undefined ? null : mesValido(query.mes, base.hoy);
  const dia = !mes
    ? (pedido ?? base.hoy)
    : pedido?.startsWith(mes)
      ? pedido
      : base.hoy.startsWith(mes)
        ? base.hoy
        : null;

  const personas = new Map(base.mascotas.flatMap((m) => m.cuidadores.map((c) => [c.id, c.nombre])));
  // Un filtro que ya no existe se ignora.
  const persona =
    typeof query.persona === "string" && (query.persona === "nadie" || personas.has(query.persona))
      ? query.persona
      : "todas";

  const semana = semanaDe(dia ?? base.hoy);
  const [desde, hasta] = mes
    ? [`${mes}-01`, sumarDias(`${sumarMeses(mes, 1)}-01`, -1)]
    : [semana[0], semana[6]];
  const [ctx, visibles, deHoy, sintomas, primeros] = await Promise.all([
    leerContexto(),
    leerEventos(
      base.mascotas.map((m) => m.id),
      desde,
      hasta,
    ),
    dia === base.hoy ? leerHoy(base) : null,
    dia === base.hoy ? leerSintomasRecientes(base.mascotas.map((m) => m.id), base.hoy) : [],
    !mes && dia === base.hoy
      ? leerGuiaReciente(
          base.mascotas
            .filter((m) => m.rol === "owner")
            .map((m) => ({ id: m.id, name: m.nombre, created_at: m.creada })),
          base.hoy,
        )
      : null,
  ]);
  const suyos = (lista: typeof visibles = []) => lista.filter((e) => tocaA(e, persona));
  const eventos = suyos(visibles);
  const delDia = deHoy ? suyos(deHoy.deHoy) : eventos.filter((e) => e.due_on === dia);
  const atrasados = suyos(deHoy?.atrasados);

  // Lo que toca va antes que la guía de primeros pasos.
  const hayPendientes = atrasados.length > 0 || delDia.some((e) => e.status === "pending");

  // A quien solo mira no le llegan avisos, así que no se le ofrecen.
  const editables = new Map(ctx.mascotas.filter(puedeEditar).map((m) => [m.id, m.nombre]));
  const porAvisar = mes
    ? undefined
    : [...(deHoy?.deHoy ?? []), ...(deHoy?.proximos ?? [])]
        .filter((e) => e.status === "pending" && editables.has(e.pet_id))
        .sort(porFechaYHora)[0];

  const filtros = { mes, dia, persona };
  const fecha = dia && formatFecha(dia, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  const resumen =
    deHoy &&
    resumenDeHoy(delDia.filter((e) => e.status === "pending").length, atrasados.length, delDia.length);

  return (
    <Avisos>
      <PageHeader
        title={
          dia === ctx.hoy ? (
            <>
              <span className="sr-only">Hoy, {fecha}</span>
              <span aria-hidden="true">
                Hoy
                <span className="block font-body text-base font-normal text-muted">{fecha}</span>
              </span>
            </>
          ) : fecha ? (
            <span className="text-2xl">{mayuscula(fecha)}</span>
          ) : (
            "Calendario"
          )
        }
        action={
          <Link
            href={enlaceHoy(
              filtros,
              mes ? { mes: null, dia: dia === ctx.hoy ? null : dia } : { mes: (dia ?? ctx.hoy).slice(0, 7) },
            )}
            scroll={false}
            className={buttonClass("secondary", "min-h-11 shrink-0 border-line px-4")}
          >
            {mes ? "Ver semana" : "Ver mes"}
          </Link>
        }
      />
      <div className="flex flex-col gap-4">
        {mes ? (
          <Calendario ctx={ctx} eventos={eventos} filtros={{ ...filtros, mes }} />
        ) : (
          <Semana ctx={ctx} dias={semana} eventos={eventos} filtros={{ ...filtros, dia: dia ?? ctx.hoy }} />
        )}
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 empty:hidden">
          {dia !== ctx.hoy && (
            <Link
              href={enlaceHoy(filtros, { mes: null, dia: null })}
              scroll={false}
              className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            >
              Volver a hoy
            </Link>
          )}
          {resumen && <p className="min-w-0 flex-[1_1_10rem] font-semibold">{resumen}</p>}
          {(personas.size > 1 || persona !== "todas") && (
            <FiltroPersona
              persona={persona}
              personas={[...personas].map(([id, nombre]) => ({ id, nombre }))}
            />
          )}
        </div>
        {dia === ctx.hoy && hayPendientes && (
          <MandarPendientes
            titulo={tituloDePendientes(ctx.hoy, persona, ctx.nombres)}
            mascotas={pendientesPorMascota({ atrasados, delDia }, ctx)}
          />
        )}
        {primeros && !hayPendientes && <PrimerosPasos {...primeros} />}
        {primeros?.guia.siguiente === "marcar" && hayPendientes && (
          <p>Toca el círculo de un cuidado cuando lo hagas. Así todos saben quién fue.</p>
        )}
        <DiaPorMascota
          ctx={ctx}
          dia={dia}
          delDia={delDia}
          atrasados={atrasados}
          proximos={suyos(deHoy?.proximos)}
          sintomas={sintomasPorMascota(sintomas, ctx)}
          filtrado={persona !== "todas"}
        />
        {primeros && hayPendientes && <PrimerosPasos {...primeros} />}
        <List>
          <FilaEnlace
            href="/cuidados"
            title="Ver todos los cuidados"
            detail="Lo que se repite, cada cuánto y su historial"
          />
        </List>
      </div>
      {porAvisar && (
        <PedirAvisos
          mascota={editables.get(porAvisar.pet_id)!}
          titulo={porAvisar.plan.title}
          cuando={`Le toca ${cuando(porAvisar.due_on, ctx.hoy)}${porAvisar.due_time ? ` ${aLas(porAvisar.due_time)}` : ""}`}
        />
      )}
    </Avisos>
  );
}

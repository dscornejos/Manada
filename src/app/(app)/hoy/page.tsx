import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Avisos } from "@/features/cuidados/Avisos";
import { Calendario } from "@/features/cuidados/Calendario";
import { leerContexto, leerEventos, leerHoy } from "@/features/cuidados/datos";
import { DiaPorMascota } from "@/features/cuidados/DiaPorMascota";
import { FiltroPersona } from "@/features/cuidados/FiltroPersona";
import { diaValido, mesValido, sumarMeses, tocaA } from "@/features/cuidados/mes";
import { SinMascotas } from "@/features/cuidados/Vacios";
import { sumarDias } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calendario" };

/** El mes y, debajo, el día elegido con cada mascota. Sin elegir nada, muestra hoy. */
export default async function PaginaHoy({ searchParams }: PageProps<"/hoy">) {
  await requireUser();
  const [ctx, query] = await Promise.all([leerContexto(), searchParams]);

  if (!ctx.mascotas.length) {
    return (
      <>
        <PageHeader title="Calendario" />
        <SinMascotas />
      </>
    );
  }

  const pedido = diaValido(query.dia);
  const mes = mesValido(query.mes ?? pedido?.slice(0, 7), ctx.hoy);
  const primero = `${mes}-01`;
  const ultimo = sumarDias(`${sumarMeses(mes, 1)}-01`, -1);
  const dia = pedido?.startsWith(mes) ? pedido : ctx.hoy.startsWith(mes) ? ctx.hoy : null;

  const personas = new Map(ctx.mascotas.flatMap((m) => m.cuidadores.map((c) => [c.id, c.nombre])));
  // Un filtro que ya no existe se ignora.
  const persona =
    typeof query.persona === "string" && (query.persona === "nadie" || personas.has(query.persona))
      ? query.persona
      : "todas";

  const [delMes, deHoy] = await Promise.all([
    leerEventos(ctx.mascotas.map((m) => m.id), primero, ultimo),
    dia === ctx.hoy ? leerHoy(ctx) : null,
  ]);
  const eventos = delMes.filter((e) => tocaA(e, persona));
  const suyos = (lista: typeof delMes = []) => lista.filter((e) => tocaA(e, persona));

  return (
    <Avisos>
      <PageHeader title="Calendario" />
      <div className="flex flex-col gap-6">
        <Calendario ctx={ctx} eventos={eventos} filtros={{ mes, dia, persona }} />
        {(personas.size > 1 || persona !== "todas") && (
          <FiltroPersona
            persona={persona}
            personas={[...personas].map(([id, nombre]) => ({ id, nombre }))}
          />
        )}
        <DiaPorMascota
          ctx={ctx}
          dia={dia}
          delDia={deHoy ? suyos(deHoy.deHoy) : eventos.filter((e) => e.due_on === dia)}
          atrasados={suyos(deHoy?.atrasados)}
          proximos={suyos(deHoy?.proximos)}
        />
        <p>
          <Link href="/cuidados" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Ver todos los cuidados
          </Link>
        </p>
      </div>
    </Avisos>
  );
}

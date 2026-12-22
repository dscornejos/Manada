import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Avisos } from "@/features/cuidados/Avisos";
import { Calendario } from "@/features/cuidados/Calendario";
import { mesValido, sumarMeses, tocaA } from "@/features/cuidados/mes";
import { leerContexto, leerEventos } from "@/features/cuidados/datos";
import { FiltrosCalendario } from "@/features/cuidados/FiltrosCalendario";
import { BotonNuevo, SinMascotas } from "@/features/cuidados/Vacios";
import { sumarDias } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calendario" };

export default async function PaginaCalendario({ searchParams }: PageProps<"/calendario">) {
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

  const mes = mesValido(query.mes, ctx.hoy);
  const primero = `${mes}-01`;
  const ultimo = sumarDias(`${sumarMeses(mes, 1)}-01`, -1);
  const personas = new Map(ctx.mascotas.flatMap((m) => m.cuidadores.map((c) => [c.id, c.nombre])));
  // Un filtro que ya no existe se ignora.
  const mascota = ctx.mascotas.find((m) => m.id === query.mascota)?.id ?? "";
  const persona =
    typeof query.persona === "string" && (query.persona === "nadie" || personas.has(query.persona))
      ? query.persona
      : "todas";

  const eventos = (
    await leerEventos(mascota ? [mascota] : ctx.mascotas.map((m) => m.id), primero, ultimo)
  ).filter((e) => tocaA(e, persona));

  const pedido =
    typeof query.dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.dia) && query.dia >= primero && query.dia <= ultimo
      ? query.dia
      : null;
  const dia = pedido ?? (ctx.hoy.startsWith(mes) ? ctx.hoy : null);

  return (
    <Avisos>
      <PageHeader title="Calendario" action={<BotonNuevo ctx={ctx} />} />
      <FiltrosCalendario
        mascota={mascota}
        persona={persona}
        mascotas={ctx.mascotas.map(({ id, nombre }) => ({ id, nombre }))}
        personas={[...personas].map(([id, nombre]) => ({ id, nombre }))}
      />
      <Calendario ctx={ctx} eventos={eventos} filtros={{ mes, dia, mascota, persona }} />
    </Avisos>
  );
}

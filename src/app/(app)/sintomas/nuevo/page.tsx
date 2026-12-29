import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { leerContexto, puedeEditar } from "@/features/cuidados/datos";
import { SinMascotas } from "@/features/cuidados/Vacios";
import { ahoraDeLaPersona } from "@/features/sintomas/datos";
import { FormularioSintoma } from "@/features/sintomas/FormularioSintoma";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Anotar síntoma" };

/** `?mascota=` llega elegida desde su bitácora. */
export default async function PaginaNuevoSintoma({ searchParams }: PageProps<"/sintomas/nuevo">) {
  await requireUser();
  const [ctx, ahora, query] = await Promise.all([leerContexto(), ahoraDeLaPersona(), searchParams]);
  const mascotas = ctx.mascotas.filter(puedeEditar);

  // Quien solo mira no tiene nada que hacer aquí.
  if (ctx.mascotas.length && !mascotas.length) redirect("/hoy");
  const pedida = mascotas.find((m) => m.id === query.mascota);
  const elegida = pedida ?? (mascotas.length === 1 ? mascotas[0] : undefined);

  return (
    <>
      <PageHeader
        volver={
          pedida
            ? { href: `/mascotas/${pedida.id}/sintomas`, texto: "Volver a Síntomas" }
            : { href: "/hoy", texto: "Volver a Hoy" }
        }
        title={elegida ? `¿Qué le pasó a ${elegida.nombre}?` : "Anotar síntoma"}
      />
      {mascotas.length === 0 ? (
        <SinMascotas />
      ) : (
        <FormularioSintoma
          mascotas={mascotas.map(({ id, nombre }) => ({ id, nombre }))}
          elegida={elegida?.id}
          ahora={ahora}
        />
      )}
    </>
  );
}

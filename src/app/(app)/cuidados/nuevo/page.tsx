import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { leerContexto, puedeEditar } from "@/features/cuidados/datos";
import { FormularioCuidado } from "@/features/cuidados/FormularioCuidado";
import { SinMascotas } from "@/features/cuidados/Vacios";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nuevo cuidado" };

/** `?mascota=<id>` deja elegida la mascota. */
export default async function PaginaNuevoCuidado({ searchParams }: PageProps<"/cuidados/nuevo">) {
  await requireUser();
  const [ctx, { mascota }] = await Promise.all([leerContexto(), searchParams]);
  const mascotas = ctx.mascotas.filter(puedeEditar);

  // Quien solo mira no tiene nada que hacer aquí.
  if (ctx.mascotas.length && !mascotas.length) redirect("/hoy");
  const elegida = mascotas.find((m) => m.id === mascota) ?? (mascotas.length === 1 ? mascotas[0] : null);

  return (
    <>
      <PageHeader title="Nuevo cuidado" />
      {mascotas.length === 0 ? (
        <SinMascotas />
      ) : (
        <FormularioCuidado
          mascotas={mascotas.map(({ id, nombre, cuidadores }) => ({ id, nombre, cuidadores }))}
          cancelar="/hoy"
          inicial={{
            pet_id: elegida?.id ?? "",
            kind: "",
            title: "",
            note: "",
            starts_on: ctx.hoy,
            times: [],
            repite: "no",
            repeat_every: "1",
            repeat_unit: "month",
            repeat_from: "scheduled",
            ends_on: "",
            remind_days_before: [0],
            assigned_to: "",
          }}
        />
      )}
    </>
  );
}

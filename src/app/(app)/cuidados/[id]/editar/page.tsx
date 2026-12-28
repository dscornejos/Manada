import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/PageHeader";
import { leerContexto, leerPlan, puedeEditar } from "@/features/cuidados/datos";
import { FormularioCuidado } from "@/features/cuidados/FormularioCuidado";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar cuidado" };

export default async function PaginaEditarCuidado({ params }: PageProps<"/cuidados/[id]/editar">) {
  await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [ctx, plan] = await Promise.all([leerContexto(), leerPlan(id)]);
  const mascota = ctx.mascotas.find((m) => m.id === plan?.pet_id);
  if (!plan || !mascota) notFound();
  if (!puedeEditar(mascota)) redirect(`/cuidados/${id}`);

  return (
    <>
      <PageHeader volver={{ href: `/cuidados/${plan.id}`, texto: `Volver a ${plan.title}` }} title={`Editar cuidado de ${mascota.nombre}`} />
      <FormularioCuidado
        planId={plan.id}
        mascotas={[mascota]}
        cancelar={`/cuidados/${plan.id}`}
        inicial={{
          pet_id: plan.pet_id,
          kind: plan.kind,
          title: plan.title,
          note: plan.note ?? "",
          starts_on: plan.starts_on,
          times: plan.times.map((hora) => hora.slice(0, 5)),
          repite: plan.repeat_every ? "si" : "no",
          repeat_every: String(plan.repeat_every ?? 1),
          repeat_unit: plan.repeat_unit ?? "month",
          repeat_from: plan.repeat_from,
          ends_on: plan.ends_on ?? "",
          remind_days_before: plan.remind_days_before,
          assigned_to: plan.assigned_to ?? "",
        }}
      />
    </>
  );
}

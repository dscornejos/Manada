import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/PageHeader";
import { Avisos } from "@/features/cuidados/Avisos";
import { leerContexto, leerEventosDelPlan, leerPlan } from "@/features/cuidados/datos";
import { DetallePlan } from "@/features/cuidados/DetallePlan";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cuidado" };

export default async function PaginaCuidado({ params }: PageProps<"/cuidados/[id]">) {
  await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [ctx, plan] = await Promise.all([leerContexto(), leerPlan(id)]);
  const mascota = ctx.mascotas.find((m) => m.id === plan?.pet_id);
  if (!plan || !mascota) notFound();
  const eventos = await leerEventosDelPlan(plan.id, ctx.hoy);

  return (
    <Avisos>
      <PageHeader volver={{ href: "/cuidados", texto: "Volver a todos los cuidados" }} title={plan.title} />
      <DetallePlan ctx={ctx} plan={plan} mascota={mascota} {...eventos} />
    </Avisos>
  );
}

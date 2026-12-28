import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { leerContexto, leerLaQueToca, leerPlan } from "@/features/cuidados/datos";
import { requireUser } from "@/lib/supabase/server";

/** El enlace fijo del grupo: siempre lleva a la vez que toca. Abrirlo no marca nada. */
export default async function PaginaToca({ params }: PageProps<"/cuidados/[id]/toca">) {
  await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [ctx, plan] = await Promise.all([leerContexto(), leerPlan(id)]);
  if (!plan) notFound();
  const evento = await leerLaQueToca(plan.id, ctx);
  redirect(evento ? `/cuidados/evento/${evento}` : `/cuidados/${plan.id}`);
}

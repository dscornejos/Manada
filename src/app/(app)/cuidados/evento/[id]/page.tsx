import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FilaEnlace, List } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { DeshacerEvento, MarcarEvento } from "@/features/cuidados/AccionesEvento";
import { Avisos } from "@/features/cuidados/Avisos";
import { leerContexto, leerEvento, leerPlan, puedeEditar } from "@/features/cuidados/datos";
import { DetalleEvento } from "@/features/cuidados/DetalleEvento";
import { marcadoPorOtro, puedeCambiar } from "@/features/cuidados/FilaEvento";
import { BotonGuardarVacuna } from "@/features/cuidados/GuardarVacuna";
import { mensajeDeEvento } from "@/features/cuidados/textos";
import { vacunaPorGuardar } from "@/features/cuidados/vacuna";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cuidado" };

/** La pantalla que abre un recordatorio: una sola vez, lista para marcarla. */
export default async function PaginaEvento({ params }: PageProps<"/cuidados/evento/[id]">) {
  await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [ctx, evento] = await Promise.all([leerContexto(), leerEvento(id)]);
  const mascota = ctx.mascotas.find((m) => m.id === evento?.pet_id);
  if (!evento || !mascota) notFound();
  const [plan, vacuna] = await Promise.all([leerPlan(evento.plan_id), vacunaPorGuardar(evento, ctx)]);

  return (
    <Avisos>
      <PageHeader volver={{ href: evento.due_on > ctx.hoy ? `/hoy?dia=${evento.due_on}` : "/hoy", texto: "Volver al calendario" }} title={evento.plan.title} />
      <div className="flex flex-col gap-6">
        <DetalleEvento ctx={ctx} evento={evento} mascota={mascota} notaDelPlan={plan?.note ?? null} />
        {vacuna && (
          <div>
            <BotonGuardarVacuna vacuna={vacuna} />
          </div>
        )}
        {evento.status === "pending"
          ? puedeEditar(mascota) && (
              <MarcarEvento
                id={evento.id}
                responsable={evento.assigned_to}
                cuidadores={mascota.cuidadores}
                mensaje={mensajeDeEvento(evento, mascota.nombre, ctx)}
              />
            )
          : puedeCambiar(evento, mascota, ctx.yo) && (
              <div>
                <DeshacerEvento id={evento.id} deOtro={marcadoPorOtro(evento, ctx)} />
              </div>
            )}
        <List>
          <FilaEnlace href={`/cuidados/${evento.plan_id}`} title="Ver todas las fechas y el historial" />
        </List>
      </div>
    </Avisos>
  );
}

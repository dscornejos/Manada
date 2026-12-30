import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { BorrarGasto } from "@/features/gastos/BorrarGasto";
import { cargarContexto, cargarNombres, type Miembro } from "@/features/gastos/datos";
import { FormularioGasto } from "@/features/gastos/FormularioGasto";
import { puedeCorregir } from "@/features/gastos/logica";

export const metadata: Metadata = { title: "Editar gasto" };

export default async function PaginaEditarGasto({ params }: PageProps<"/gastos/[id]">) {
  const { id } = await params;
  const contexto = await cargarContexto();
  if (!z.guid().safeParse(id).success) notFound();

  const { data: gasto, error } = await contexto.supabase
    .from("expenses")
    .select("pet_id, amount, category, spent_on, paid_by, note, created_by")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el gasto: ${error.message}`);
  const mascota = contexto.mascotas.find((m) => m.id === gasto?.pet_id);
  if (!gasto || !mascota) notFound();

  if (!puedeCorregir(mascota.rol, gasto.created_by, contexto.yo)) {
    return (
      <>
        <PageHeader volver={{ href: "/gastos", texto: "Volver a Gastos" }} title="Editar gasto" />
        <EmptyState
          title="No puedes cambiar este gasto"
          action={<ButtonLink href="/gastos">Ver los gastos</ButtonLink>}
        >
          Un dueño puede corregirlo. Los cuidadores solo cambian lo que anotaron.
        </EmptyState>
      </>
    );
  }

  // Quien pagó puede haber salido de la mascota: se ofrece para no perder el dato.
  let pagadores: Miembro[] = mascota.miembros;
  if (!pagadores.some((p) => p.id === gasto.paid_by)) {
    const nombreDe = await cargarNombres(contexto, [gasto.paid_by]);
    pagadores = [...pagadores, { id: gasto.paid_by ?? "", nombre: nombreDe(gasto.paid_by) }];
  }

  return (
    <>
      <PageHeader volver={{ href: "/gastos", texto: "Volver a Gastos" }} title="Editar gasto" />
      <p className="mb-4 text-muted">Gasto de {mascota.nombre}.</p>
      <div className="flex flex-col gap-6">
        <FormularioGasto
          id={id}
          mascotas={[{ id: mascota.id, nombre: mascota.nombre, pagadores }]}
          inicial={{
            mascota: mascota.id,
            monto: gasto.amount.toFixed(2),
            categoria: gasto.category,
            fecha: gasto.spent_on,
            pagador: gasto.paid_by ?? "",
            nota: gasto.note ?? "",
          }}
          yo={contexto.yo}
          hoy={contexto.hoy}
        />
        <BorrarGasto id={id} />
      </div>
    </>
  );
}

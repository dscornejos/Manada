import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { BorrarPeso } from "@/features/mascotas/Acciones";
import { hoyDeLaPersona, leerMascota, leerPeso } from "@/features/mascotas/datos";
import { FormularioPeso } from "@/features/mascotas/FormularioPeso";
import { puedeCorregir } from "@/features/mascotas/modelo";
import { Volver } from "@/features/mascotas/Volver";

export const metadata: Metadata = { title: "Editar peso" };

export default async function PaginaEditarPeso({
  params,
}: PageProps<"/mascotas/[id]/peso/[pesoId]">) {
  const { id, pesoId } = await params;
  const { rol, yo } = await leerMascota(id);
  const peso = await leerPeso(id, pesoId);
  if (!puedeCorregir(rol, peso.created_by, yo)) redirect(`/mascotas/${id}/peso`);
  const hoy = await hoyDeLaPersona();

  return (
    <>
      <Volver href={`/mascotas/${id}/peso`}>Peso</Volver>
      <PageHeader title="Editar peso" />
      <FormularioPeso petId={id} peso={peso} hoy={hoy} />
      <div className="mt-8">
        <BorrarPeso petId={id} pesoId={peso.id} />
      </div>
    </>
  );
}

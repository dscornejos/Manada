import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { BorrarRegistro } from "@/features/mascotas/Acciones";
import { hoyDeLaPersona, leerMascota, leerRegistro } from "@/features/mascotas/datos";
import { FormularioRegistro } from "@/features/mascotas/FormularioRegistro";
import { puedeCorregir } from "@/features/mascotas/modelo";
import { Volver } from "@/features/mascotas/Volver";

export const metadata: Metadata = { title: "Editar registro de salud" };

export default async function PaginaEditarRegistro({
  params,
}: PageProps<"/mascotas/[id]/salud/[registroId]">) {
  const { id, registroId } = await params;
  const { rol, yo } = await leerMascota(id);
  const registro = await leerRegistro(id, registroId);
  if (!puedeCorregir(rol, registro.created_by, yo)) redirect(`/mascotas/${id}/salud`);
  const hoy = await hoyDeLaPersona();

  return (
    <>
      <Volver href={`/mascotas/${id}/salud`}>Salud</Volver>
      <PageHeader title="Editar registro" />
      <FormularioRegistro petId={id} registro={registro} hoy={hoy} />
      <div className="mt-8">
        <BorrarRegistro petId={id} registroId={registro.id} />
      </div>
    </>
  );
}

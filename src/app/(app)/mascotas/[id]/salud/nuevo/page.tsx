import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { hoyDeLaPersona, leerMascota } from "@/features/mascotas/datos";
import { FormularioRegistro } from "@/features/mascotas/FormularioRegistro";
import { puedeAgregar } from "@/features/mascotas/modelo";

export const metadata: Metadata = { title: "Agregar registro de salud" };

export default async function PaginaNuevoRegistro({
  params,
}: PageProps<"/mascotas/[id]/salud/nuevo">) {
  const { id } = await params;
  const { rol } = await leerMascota(id);
  if (!puedeAgregar(rol)) redirect(`/mascotas/${id}/salud`);
  const hoy = await hoyDeLaPersona();

  return (
    <>
      <PageHeader volver={{ href: `/mascotas/${id}/salud`, texto: "Volver a Salud" }} title="Agregar registro" />
      <FormularioRegistro petId={id} hoy={hoy} />
    </>
  );
}

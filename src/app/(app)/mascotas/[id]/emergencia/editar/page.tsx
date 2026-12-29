import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { leerMascota } from "@/features/mascotas/datos";
import { FormularioEmergencia } from "@/features/mascotas/FormularioEmergencia";

export const metadata: Metadata = { title: "Editar emergencia" };

export default async function PaginaEditarEmergencia({
  params,
}: PageProps<"/mascotas/[id]/emergencia/editar">) {
  const { id } = await params;
  const { mascota, rol } = await leerMascota(id);
  const ficha = `/mascotas/${id}/emergencia`;
  if (rol !== "owner") redirect(ficha);

  return (
    <>
      <PageHeader
        volver={{ href: ficha, texto: "Volver a Emergencia" }}
        title="Teléfonos de emergencia"
      />
      <FormularioEmergencia petId={id} ficha={mascota} />
    </>
  );
}

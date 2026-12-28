import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { hoyDeLaPersona } from "@/features/mascotas/datos";
import { FormularioMascota } from "@/features/mascotas/FormularioMascota";

export const metadata: Metadata = { title: "Agregar mascota" };

export default async function PaginaNuevaMascota() {
  const hoy = await hoyDeLaPersona();
  return (
    <>
      <PageHeader volver={{ href: "/mascotas", texto: "Volver a Mascotas" }} title="Agregar mascota" />
      <FormularioMascota hoy={hoy} />
    </>
  );
}

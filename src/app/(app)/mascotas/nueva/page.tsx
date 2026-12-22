import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { hoyDeLaPersona } from "@/features/mascotas/datos";
import { FormularioMascota } from "@/features/mascotas/FormularioMascota";
import { Volver } from "@/features/mascotas/Volver";

export const metadata: Metadata = { title: "Agregar mascota" };

export default async function PaginaNuevaMascota() {
  const hoy = await hoyDeLaPersona();
  return (
    <>
      <Volver href="/mascotas">Mascotas</Volver>
      <PageHeader title="Agregar mascota" />
      <FormularioMascota hoy={hoy} />
    </>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { ArchivarMascota, BorrarMascota } from "@/features/mascotas/Acciones";
import { hoyDeLaPersona, leerMascota } from "@/features/mascotas/datos";
import { FormularioMascota } from "@/features/mascotas/FormularioMascota";
import { Volver } from "@/features/mascotas/Volver";

export const metadata: Metadata = { title: "Editar perfil" };

export default async function PaginaEditarMascota({ params }: PageProps<"/mascotas/[id]/editar">) {
  const { id } = await params;
  const { mascota, rol } = await leerMascota(id);
  if (rol !== "owner") redirect(`/mascotas/${id}`);
  const hoy = await hoyDeLaPersona();

  return (
    <>
      <Volver href={`/mascotas/${id}`}>{mascota.name}</Volver>
      <PageHeader title="Editar perfil" />
      <FormularioMascota mascota={mascota} hoy={hoy} />

      <section className="mt-10 flex flex-col items-start gap-3 border-t border-line pt-6">
        <h2>Archivar o borrar</h2>
        <p className="text-muted">
          Archivar guarda todo su historial y la saca de la lista principal. Borrar lo elimina para
          siempre.
        </p>
        <ArchivarMascota petId={id} archivada={mascota.archived_at !== null} />
        <BorrarMascota petId={id} nombre={mascota.name} />
      </section>
    </>
  );
}

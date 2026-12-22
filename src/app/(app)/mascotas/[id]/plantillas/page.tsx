import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { AVISO_PLANTILLAS } from "@/features/cuidados/plantillas";
import { leerMascota, leerPlantillas } from "@/features/mascotas/datos";
import { FormularioPlantillas } from "@/features/mascotas/FormularioPlantillas";
import { hoyDeLosCuidados, puedeAgregar } from "@/features/mascotas/modelo";
import { Volver } from "@/features/mascotas/Volver";

export const metadata: Metadata = { title: "Cuidados sugeridos" };

export default async function PaginaPlantillas({
  params,
  searchParams,
}: PageProps<"/mascotas/[id]/plantillas">) {
  const { id } = await params;
  const { mascota, rol } = await leerMascota(id);
  if (!puedeAgregar(rol)) redirect(`/mascotas/${id}`);
  const hoy = hoyDeLosCuidados();
  const [plantillas, consulta] = await Promise.all([
    leerPlantillas(id, mascota.species),
    searchParams,
  ]);

  return (
    <>
      <Volver href={`/mascotas/${id}`}>{mascota.name}</Volver>
      <PageHeader title="Cuidados sugeridos" />
      <div className="flex flex-col gap-4">
        {consulta.foto === "error" && (
          <FormMessage>
            Guardamos a {mascota.name}, pero no su foto. Súbela desde “Editar perfil”.
          </FormMessage>
        )}
        {plantillas.length === 0 ? (
          <EmptyState
            title="No hay sugerencias todavía"
            action={<ButtonLink href={`/mascotas/${id}`}>Ver su perfil</ButtonLink>}
          >
            Puedes crear sus cuidados más adelante.
          </EmptyState>
        ) : (
          <>
            <p className="text-muted">
              Elige lo que quieras recordar de {mascota.name}. Podrás cambiarlo después.
            </p>
            <FormMessage tono="info">{AVISO_PLANTILLAS}</FormMessage>
            <FormularioPlantillas petId={id} plantillas={plantillas} hoy={hoy} />
          </>
        )}
      </div>
    </>
  );
}

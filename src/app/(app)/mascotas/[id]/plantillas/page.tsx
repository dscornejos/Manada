import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { AVISO_PLANTILLAS, esDeSalud } from "@/features/cuidados/plantillas";
import { leerMascota, leerPlantillas } from "@/features/mascotas/datos";
import { FormularioPlantillas } from "@/features/mascotas/FormularioPlantillas";
import { esDiaria } from "@/features/mascotas/rutina";
import { hoyDeLosCuidados, puedeAgregar } from "@/features/mascotas/modelo";

export const metadata: Metadata = { title: "Cuidados sugeridos" };

export default async function PaginaPlantillas({
  params,
  searchParams,
}: PageProps<"/mascotas/[id]/plantillas">) {
  const { id } = await params;
  const { mascota, rol } = await leerMascota(id);
  if (!puedeAgregar(rol)) redirect(`/mascotas/${id}`);
  const hoy = hoyDeLosCuidados();
  const [todas, consulta] = await Promise.all([
    leerPlantillas(id, mascota.species),
    searchParams,
  ]);
  const alta = consulta.alta === "1";
  // Lo de todos los días ya se ofreció en el paso anterior.
  const plantillas = alta ? todas.filter((p) => !esDiaria(p)) : todas;
  const sinRevisar = plantillas.some((p) => esDeSalud(p.kind) && !p.reviewed_by_vet);

  return (
    <>
      <PageHeader volver={{ href: `/mascotas/${id}`, texto: `Volver a ${mascota.name}` }} title="Cuidados sugeridos" />
      <div className="flex flex-col gap-4">
        {consulta.foto === "error" && (
          <FormMessage>
            Guardamos a {mascota.name}, pero no su foto. Súbela desde “Editar perfil”.
          </FormMessage>
        )}
        {plantillas.length === 0 ? (
          <EmptyState
            title="No hay sugerencias todavía"
            action={
              <ButtonLink href={alta ? "/hoy" : `/mascotas/${id}`}>
                {alta ? "Ir a Hoy" : "Ver su perfil"}
              </ButtonLink>
            }
          >
            Puedes crear sus cuidados más adelante.
          </EmptyState>
        ) : (
          <>
            <p className="text-muted">
              Elige lo que quieras recordar de {mascota.name}. Podrás cambiarlo después.
            </p>
            <FormMessage tono="info">
              {AVISO_PLANTILLAS}
              {sinRevisar && " Ningún veterinario las revisó: confirma con el tuyo antes de seguirlas."}
            </FormMessage>
            <FormularioPlantillas petId={id} plantillas={plantillas} hoy={hoy} alta={alta} />
          </>
        )}
      </div>
    </>
  );
}

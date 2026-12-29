import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { leerMascota } from "@/features/mascotas/datos";
import { puedeCorregir } from "@/features/mascotas/modelo";
import { BorrarSintoma } from "@/features/sintomas/BorrarSintoma";
import { ahoraDeLaPersona, leerSintoma } from "@/features/sintomas/datos";
import { FormularioSintoma } from "@/features/sintomas/FormularioSintoma";

export const metadata: Metadata = { title: "Editar síntoma" };

export default async function PaginaEditarSintoma({
  params,
}: PageProps<"/mascotas/[id]/sintomas/[sintomaId]">) {
  const { id, sintomaId } = await params;
  const { mascota, rol, yo } = await leerMascota(id);
  const [sintoma, ahora] = await Promise.all([leerSintoma(id, sintomaId), ahoraDeLaPersona()]);
  if (!puedeCorregir(rol, sintoma.created_by, yo)) redirect(`/mascotas/${id}/sintomas`);

  return (
    <>
      <PageHeader
        volver={{ href: `/mascotas/${id}/sintomas`, texto: "Volver a Síntomas" }}
        title="Editar síntoma"
      />
      <FormularioSintoma
        mascotas={[{ id, nombre: mascota.name }]}
        elegida={id}
        sintoma={sintoma}
        ahora={ahora}
      />
      <div className="mt-8">
        <BorrarSintoma petId={id} sintomaId={sintoma.id} />
      </div>
    </>
  );
}

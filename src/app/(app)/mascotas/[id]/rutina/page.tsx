import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CollarHeader, type CollarColor } from "@/components/Collar";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { leerMascota, leerTitulosActivos } from "@/features/mascotas/datos";
import { FormularioRutina } from "@/features/mascotas/FormularioRutina";
import { puedeAgregar } from "@/features/mascotas/modelo";
import { RUTINAS } from "@/features/mascotas/rutina";

export const metadata: Metadata = { title: "Rutina de cada día" };

export default async function PaginaRutina({ params, searchParams }: PageProps<"/mascotas/[id]/rutina">) {
  const { id } = await params;
  const { mascota, fotoUrl, rol } = await leerMascota(id);
  if (!puedeAgregar(rol) || mascota.archived_at) redirect(`/mascotas/${id}`);
  const [puestos, consulta] = await Promise.all([leerTitulosActivos(id), searchParams]);

  return (
    <>
      <PageHeader volver={{ href: `/mascotas/${id}`, texto: `Volver a ${mascota.name}` }} title="Rutina de cada día" />
      <div className="flex flex-col gap-4">
        <CollarHeader nombre={mascota.name} color={mascota.collar_color as CollarColor} fotoUrl={fotoUrl} />
        {consulta.foto === "error" && (
          <FormMessage>
            Guardamos a {mascota.name}, pero no su foto. Súbela desde “Editar perfil”.
          </FormMessage>
        )}
        <div>
          <h2 className="break-words">¿Qué hace {mascota.name} cada día?</h2>
          <p className="text-muted">Así tu familia verá quién ya lo hizo. Las horas se pueden cambiar.</p>
        </div>
        <FormularioRutina
          petId={id}
          alta={consulta.alta === "1"}
          cuidados={RUTINAS[mascota.species].map((c) => ({ ...c, puesto: puestos.has(c.titulo) }))}
        />
      </div>
    </>
  );
}

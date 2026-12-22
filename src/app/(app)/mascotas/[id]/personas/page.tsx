import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollarHeader } from "@/components/Collar";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { ListaPersonas } from "@/features/miembros/ListaPersonas";
import { leerPersonas } from "@/features/miembros/personas";
import { Salir } from "@/features/miembros/Salir";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Personas" };

export default async function PaginaPersonas({
  params,
  searchParams,
}: PageProps<"/mascotas/[id]/personas">) {
  await requireUser();
  const datos = await leerPersonas((await params).id);
  if (!datos) notFound();

  const { mascota, miRol, personas, pendientes } = datos;
  const recienLlegado = (await searchParams).bienvenida === "1";
  const unicoDueno = miRol === "owner" && personas.filter((p) => p.rol === "owner").length === 1;

  return (
    <>
      {/* prefetch={false}: el perfil lo construye otra parte. */}
      <Link
        href={`/mascotas/${mascota.id}`}
        prefetch={false}
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Volver a {mascota.nombre}
      </Link>
      <PageHeader title="Personas" />
      <div className="mb-4">
        <CollarHeader nombre={mascota.nombre} color={mascota.color} fotoUrl={mascota.fotoUrl} />
      </div>
      {recienLlegado && (
        <div className="mb-4">
          <FormMessage tono="ok">Ya eres parte de la manada de {mascota.nombre}.</FormMessage>
        </div>
      )}

      <ListaPersonas
        mascota={{ id: mascota.id, nombre: mascota.nombre }}
        miRol={miRol}
        personas={personas}
        pendientes={pendientes}
      />

      <section aria-labelledby="salir" className="mt-10 flex flex-col items-start gap-3">
        <h2 id="salir">Salir</h2>
        {unicoDueno ? (
          <p className="text-muted">
            Eres el único dueño de {mascota.nombre}. Para salir, primero haz dueño a otra persona.
          </p>
        ) : (
          <Salir petId={mascota.id} mascota={mascota.nombre} />
        )}
      </section>
    </>
  );
}

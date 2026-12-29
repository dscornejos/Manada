import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { ButtonLink } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { GuardarPdf } from "@/features/mascotas/GuardarPdf";
import { puedeAgregar } from "@/features/mascotas/modelo";
import { Resumen } from "@/features/mascotas/Resumen";
import { leerResumen } from "@/features/mascotas/resumenDatos";

export const metadata: Metadata = { title: "Resumen para el veterinario" };

const ENLACE = "inline-flex min-h-11 min-w-11 items-center underline underline-offset-4";

export default async function PaginaResumen({ params }: PageProps<"/mascotas/[id]/resumen">) {
  const { id } = await params;
  const { resumen, rol } = await leerResumen(id);
  const { nombre } = resumen;

  return (
    <>
      <PageHeader
        volver={{ href: `/mascotas/${id}`, texto: `Volver a ${nombre}` }}
        title="Resumen para el veterinario"
      />
      {resumen.vacio ? (
        <EmptyState
          title="Todavía no hay qué resumir"
          action={
            puedeAgregar(rol) ? (
              <ButtonLink href={`/mascotas/${id}/salud/nuevo`}>Agregar en Salud</ButtonLink>
            ) : undefined
          }
        >
          Aquí se juntan las alergias, síntomas, vacunas, medicinas, consultas y el peso de {nombre} cuando
          alguien los anota.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <p>
              Muéstralo en la consulta o envíalo en PDF. Incluye las notas de Salud, de los
              síntomas y de las medicinas; quien reciba el PDF podrá leerlas.
            </p>
            <GuardarPdf petId={id} nombre={nombre} />
          </div>
          <Resumen resumen={resumen} />
          {puedeAgregar(rol) && (
            <p>
              ¿Falta algo? Agrégalo en{" "}
              <Link href={`/mascotas/${id}/salud`} className={ENLACE}>
                Salud
              </Link>
              ,{" "}
              <Link href={`/mascotas/${id}/sintomas`} className={ENLACE}>
                Síntomas
              </Link>
              ,{" "}
              <Link href={`/mascotas/${id}/peso`} className={ENLACE}>
                Peso
              </Link>{" "}
              o{" "}
              <Link href="/cuidados" className={ENLACE}>
                Cuidados
              </Link>
              , donde van las medicinas.
            </p>
          )}
        </div>
      )}
    </>
  );
}

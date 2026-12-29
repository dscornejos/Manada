import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { leerMascota, leerRegistros } from "@/features/mascotas/datos";
import { contactos, enlaceLlamar } from "@/features/mascotas/emergencia";
import { puedeAgregar } from "@/features/mascotas/modelo";

export const metadata: Metadata = { title: "Emergencia" };

export default async function PaginaEmergencia({ params }: PageProps<"/mascotas/[id]/emergencia">) {
  const { id } = await params;
  const { mascota, rol } = await leerMascota(id);
  const alergias = (await leerRegistros(id)).filter((r) => r.kind === "allergy");
  const llamar = contactos(mascota);
  const editar = `/mascotas/${id}/emergencia/editar`;

  return (
    <>
      <PageHeader
        volver={{ href: `/mascotas/${id}`, texto: `Volver a ${mascota.name}` }}
        title={`Emergencia de ${mascota.name}`}
        action={
          rol === "owner" && llamar.length > 0 ? (
            <ButtonLink variant="secondary" href={editar}>
              Editar
            </ButtonLink>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-4">
        {llamar.length === 0 ? (
          <EmptyState
            title="Aún no hay a quién llamar"
            action={rol === "owner" ? <ButtonLink href={editar}>Agregar teléfonos</ButtonLink> : undefined}
          >
            {rol === "owner"
              ? `Anota el veterinario de ${mascota.name} y una clínica de 24 horas. Los verán todas las personas que la cuidan.`
              : "Pídele a un dueño que anote el veterinario y una clínica de 24 horas."}
          </EmptyState>
        ) : (
          llamar.map((c) => (
            <Card key={c.titulo} className="flex flex-col gap-3">
              <div className="break-words">
                <h2 className="text-lg">{c.titulo}</h2>
                {c.nombre && <p>{c.nombre}</p>}
                {c.direccion && <p className="text-muted">{c.direccion}</p>}
              </div>
              <a
                href={enlaceLlamar(c.telefono)}
                aria-label={`Llamar al ${c.telefono}, ${c.nombre ?? c.titulo}`}
                className={buttonClass("primary", "min-h-14 text-lg")}
              >
                Llamar al {c.telefono}
              </a>
            </Card>
          ))
        )}

        <Card>
          <h2 className="text-lg">Alergias</h2>
          {alergias.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-2">
              {alergias.map((a) => (
                <li key={a.id} className="break-words">
                  <p className="font-semibold">{a.title}</p>
                  {a.note && <p className="whitespace-pre-line text-muted">{a.note}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1">No hay alergias anotadas.</p>
          )}
          {puedeAgregar(rol) && (
            <Link
              href={`/mascotas/${id}/salud`}
              className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Ver o agregar en Salud
            </Link>
          )}
        </Card>
      </div>
    </>
  );
}

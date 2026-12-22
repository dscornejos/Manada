import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { List } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { firmar, leerAutores, leerMascota, leerRegistros } from "@/features/mascotas/datos";
import { puedeAgregar, puedeCorregir, TIPOS_SALUD } from "@/features/mascotas/modelo";
import { Volver } from "@/features/mascotas/Volver";
import { formatFecha } from "@/lib/fechas";

export const metadata: Metadata = { title: "Salud" };

const ENLACE = "inline-flex min-h-11 items-center underline underline-offset-4";

export default async function PaginaSalud({ params }: PageProps<"/mascotas/[id]/salud">) {
  const { id } = await params;
  const { mascota, rol, yo } = await leerMascota(id);
  const registros = await leerRegistros(id);
  const [autor, adjuntos] = await Promise.all([
    leerAutores(registros.map((r) => r.created_by)),
    firmar(registros.map((r) => r.attachment_path)),
  ]);
  const agregar = puedeAgregar(rol) ? (
    <ButtonLink href={`/mascotas/${id}/salud/nuevo`}>Agregar</ButtonLink>
  ) : undefined;

  return (
    <>
      <Volver href={`/mascotas/${id}`}>{mascota.name}</Volver>
      <PageHeader title="Salud" action={registros.length > 0 ? agregar : undefined} />
      {registros.length === 0 ? (
        <EmptyState title="Sin registros todavía" action={agregar}>
          Aquí van las alergias, los antecedentes, las vacunas aplicadas y las consultas de{" "}
          {mascota.name}.
        </EmptyState>
      ) : (
        <List>
          {registros.map((r) => {
            const adjunto = adjuntos.get(r.attachment_path ?? "");
            return (
              <li key={r.id} className="flex flex-col gap-1 px-4 py-3">
                <p className="text-sm text-muted">
                  {TIPOS_SALUD[r.kind]}
                  {r.occurred_on && ` · ${formatFecha(r.occurred_on)}`}
                </p>
                <h2 className="text-lg break-words">{r.title}</h2>
                {r.note && <p className="break-words whitespace-pre-line">{r.note}</p>}
                <p className="text-sm text-muted">Anotado por {autor(r.created_by)}</p>
                <div className="flex flex-wrap gap-x-5">
                  {adjunto && (
                    <a href={adjunto} target="_blank" rel="noreferrer" className={ENLACE}>
                      Ver adjunto<span className="sr-only"> de {r.title} (se abre aparte)</span>
                    </a>
                  )}
                  {puedeCorregir(rol, r.created_by, yo) && (
                    <Link href={`/mascotas/${id}/salud/${r.id}`} className={ENLACE}>
                      Editar<span className="sr-only"> {r.title}</span>
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </List>
      )}
    </>
  );
}

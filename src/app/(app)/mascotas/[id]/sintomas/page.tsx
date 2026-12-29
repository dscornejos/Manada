import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { Card, List } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { cuando, mayuscula } from "@/features/cuidados/textos";
import { firmar, leerAutores, leerMascota } from "@/features/mascotas/datos";
import { puedeAgregar, puedeCorregir } from "@/features/mascotas/modelo";
import { ahoraDeLaPersona, leerSintomas, LIMITE_SINTOMAS } from "@/features/sintomas/datos";
import {
  DIAS_RESUMEN,
  momento,
  nombreSintoma,
  resumirSintomas,
  veces,
} from "@/features/sintomas/modelo";

export const metadata: Metadata = { title: "Síntomas" };

const ENLACE = "inline-flex min-h-11 min-w-11 items-center underline underline-offset-4";

export default async function PaginaSintomas({ params }: PageProps<"/mascotas/[id]/sintomas">) {
  const { id } = await params;
  const { mascota, rol, yo } = await leerMascota(id);
  const [sintomas, { dia: hoy }] = await Promise.all([leerSintomas(id), ahoraDeLaPersona()]);
  const [autor, fotos] = await Promise.all([
    leerAutores(sintomas.map((s) => s.created_by)),
    firmar(sintomas.map((s) => s.photo_path)),
  ]);
  const resumen = resumirSintomas(sintomas, hoy);
  const anotar =
    puedeAgregar(rol) && !mascota.archived_at ? (
      <ButtonLink href={`/sintomas/nuevo?mascota=${id}`}>Anotar</ButtonLink>
    ) : undefined;

  return (
    <>
      <PageHeader
        volver={{ href: `/mascotas/${id}`, texto: `Volver a ${mascota.name}` }}
        title="Síntomas"
        action={sintomas.length > 0 ? anotar : undefined}
      />
      {sintomas.length === 0 ? (
        <EmptyState title="Sin síntomas anotados" action={anotar}>
          {anotar
            ? `Si ${mascota.name} vomita, no come o hace algo raro, anótalo aquí. Lo verán todos los que cuidan a ${mascota.name} y podrás mostrarlo en la consulta.`
            : `Aquí se ve si ${mascota.name} vomitó, no comió o hizo algo raro, y si se repite.`}
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <h2>Últimos {DIAS_RESUMEN} días</h2>
            {resumen.length === 0 ? (
              <p>No hay síntomas en estos días.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {resumen.map((r) => (
                  <li key={r.clave} className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="min-w-0 font-semibold break-words">{r.nombre}</span>
                    <span>
                      {veces(r.veces)}
                      <span className="text-muted">
                        {r.veces > 1 ? ", la última " : ", "}
                        {cuando(r.ultima, hoy)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-muted">
              Esta lista no reemplaza a tu veterinario. Si algo se repite o te preocupa, llámalo.
            </p>
          </Card>
          <List aria-label="Todos los síntomas">
            {sintomas.map((s) => {
              const foto = fotos.get(s.photo_path ?? "");
              const nombre = nombreSintoma(s);
              return (
                <li key={s.id} className="flex gap-3 px-4 py-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-sm text-muted">{mayuscula(momento(s, hoy))}</p>
                    <h2 className="text-lg break-words">{nombre}</h2>
                    {s.note && <p className="break-words whitespace-pre-line">{s.note}</p>}
                    <p className="text-sm text-muted">Anotado por {autor(s.created_by)}</p>
                    {puedeCorregir(rol, s.created_by, yo) && (
                      <Link href={`/mascotas/${id}/sintomas/${s.id}`} className={`${ENLACE} self-start`}>
                        Editar<span className="sr-only"> {nombre}</span>
                      </Link>
                    )}
                  </div>
                  {foto && (
                    <a href={foto} target="_blank" rel="noreferrer" className="shrink-0 self-start">
                      {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada y temporal */}
                      <img
                        src={foto}
                        alt={`Foto de ${nombre}, ${momento(s, hoy)} (se abre aparte)`}
                        loading="lazy"
                        className="size-20 rounded-input object-cover"
                      />
                    </a>
                  )}
                </li>
              );
            })}
          </List>
          {sintomas.length === LIMITE_SINTOMAS && (
            <p className="text-sm text-muted">Se ven los {LIMITE_SINTOMAS} más recientes.</p>
          )}
        </div>
      )}
    </>
  );
}

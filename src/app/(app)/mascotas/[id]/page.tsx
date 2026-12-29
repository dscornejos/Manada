import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Card, FilaEnlace, List } from "@/components/Card";
import { CollarPuesto, type CollarColor } from "@/components/Collar";
import { FormMessage } from "@/components/FormMessage";
import { Icono } from "@/components/Icono";
import { Agregados } from "@/features/mascotas/Agregados";
import {
  hoyDeLaPersona,
  leerMascota,
  leerPesos,
  leerRegistros,
  leerTitulosActivos,
} from "@/features/mascotas/datos";
import { edad, formatKg } from "@/features/mascotas/formato";
import { PrimerosPasos } from "@/features/mascotas/PrimerosPasos";
import { leerGuia } from "@/features/mascotas/primerosPasosDatos";
import { ESPECIES, puedeAgregar, SEXOS } from "@/features/mascotas/modelo";
import { resumenCuidados } from "@/features/mascotas/rutina";
import { IndicacionesDeLaCasa } from "@/features/miembros/Estadias";
import { formatFecha } from "@/lib/fechas";

const SOBRE_COLLAR =
  "flex size-12 items-center justify-center rounded-full outline-current! active:bg-ink/20";

export async function generateMetadata({ params }: PageProps<"/mascotas/[id]">): Promise<Metadata> {
  const { mascota } = await leerMascota((await params).id);
  return { title: mascota.name };
}

export default async function PaginaPerfil({ params, searchParams }: PageProps<"/mascotas/[id]">) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  // Todo a la vez. Quien no es miembro recibe listas vacías y leerMascota responde 404.
  const [{ mascota, fotoUrl, rol }, registros, pesos, hoy, activos, { agregados }] = await Promise.all([
    leerMascota(id),
    leerRegistros(id),
    leerPesos(id),
    hoyDeLaPersona(),
    leerTitulosActivos(id),
    searchParams,
  ]);
  const guia = rol === "owner" && !mascota.archived_at ? await leerGuia(mascota, hoy) : null;
  const alergias = registros.filter((r) => r.kind === "allergy");

  const datos: [string, string][] = [
    ["Especie", ESPECIES[mascota.species]],
    ["Raza", mascota.breed ?? "Sin anotar"],
    [
      "Edad",
      mascota.birth_date
        ? `${edad(mascota.birth_date, hoy)}${mascota.birth_date_approximate ? " (aprox.)" : ""}`
        : "Sin anotar",
    ],
    ["Nacimiento", mascota.birth_date ? formatFecha(mascota.birth_date) : "Sin anotar"],
    ["Sexo", mascota.sex === "unknown" ? "Sin anotar" : SEXOS[mascota.sex]],
    ["Esterilización", mascota.neutered === null ? "Sin anotar" : mascota.neutered ? "Sí" : "No"],
  ];

  const anotados = datos.filter(([, valor]) => valor !== "Sin anotar");
  const faltan = datos.filter(([, valor]) => valor === "Sin anotar");
  const recien =
    typeof agregados === "string" && /^\d{1,2}$/.test(agregados) ? Number(agregados) : 0;

  const secciones = [
    {
      href: "/cuidados",
      titulo: "Cuidados",
      detalle: activos.size > 0 ? resumenCuidados([...activos]) : "Todavía no tiene",
    },
    {
      href: `/mascotas/${id}/emergencia`,
      titulo: "Emergencia",
      detalle: "A quién llamar y sus alergias",
    },
    {
      href: `/mascotas/${id}/salud`,
      titulo: "Salud",
      detalle:
        registros.length === 0
          ? "Sin registros"
          : `${registros.length} ${registros.length === 1 ? "registro" : "registros"}`,
    },
    {
      href: `/mascotas/${id}/sintomas`,
      titulo: "Síntomas",
      detalle: "Qué le pasó, cuándo y si se repite",
    },
    {
      href: `/mascotas/${id}/peso`,
      titulo: "Peso",
      detalle: pesos[0]
        ? `${formatKg(pesos[0].kg)} el ${formatFecha(pesos[0].weighed_on)}`
        : "Sin pesajes",
    },
    {
      href: `/mascotas/${id}/carne`,
      titulo: "Carné de vacunas",
      detalle: "Para mostrar o enviar con un link o QR",
    },
    {
      href: `/mascotas/${id}/resumen`,
      titulo: "Resumen para el veterinario",
      detalle: "Para la consulta, también en PDF",
    },
    { href: `/mascotas/${id}/personas`, titulo: "Personas", detalle: "Quién la cuida" },
    ...(puedeAgregar(rol) && !mascota.archived_at
      ? [
          {
            href: `/mascotas/${id}/plantillas`,
            titulo: "Cuidados sugeridos",
            detalle: `Agrega vacunas, baños y más para ${mascota.name}`,
          },
        ]
      : []),
  ];

  return (
    <>
      <div className="-mx-4 -mt-(--arriba) mb-6">
        <CollarPuesto
          nombre={mascota.name}
          color={mascota.collar_color as CollarColor}
          fotoUrl={fotoUrl}
          size="lg"
        >
          <div className="flex min-h-14 items-center justify-between px-1 pt-[env(safe-area-inset-top)]">
            <Link href="/mascotas" aria-label="Volver a Mascotas" className={SOBRE_COLLAR}>
              <Icono nombre="atras" />
            </Link>
            {rol === "owner" && (
              <Link
                href={`/mascotas/${id}/editar`}
                aria-label="Editar perfil"
                className={SOBRE_COLLAR}
              >
                <Icono nombre="editar" />
              </Link>
            )}
          </div>
        </CollarPuesto>
        <div className="mt-3 px-4 text-center">
          <h1 className="break-words">{mascota.name}</h1>
          <p className="text-muted">
            {[
              mascota.breed ?? ESPECIES[mascota.species],
              mascota.birth_date && edad(mascota.birth_date, hoy),
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-4">
        {mascota.archived_at && (
          <FormMessage tono="info">{mascota.name} está en el archivo.</FormMessage>
        )}
        <IndicacionesDeLaCasa petId={id} />

        {recien > 0 && <Agregados cuantos={recien} mascota={mascota.name} />}

        {guia && <PrimerosPasos mascota={mascota} guia={guia} />}

        <List>
          {secciones.map(({ href, titulo, detalle }) => (
            <FilaEnlace key={href} href={href} title={titulo} detail={detalle} />
          ))}
        </List>

        <Card>
          <dl className="grid grid-cols-2 gap-4">
            {anotados.map(([nombre, valor]) => (
              <div key={nombre}>
                <dt className="text-sm text-muted">{nombre}</dt>
                <dd className="font-semibold break-words">{valor}</dd>
              </div>
            ))}
          </dl>
          {faltan.length > 0 && (
            <p className="mt-3 text-sm text-muted">
              {`Falta anotar: ${faltan.map(([nombre]) => nombre.toLocaleLowerCase("es-PE")).join(", ")}.`}
              {rol === "owner" && (
                <>
                  {" "}
                  <Link
                    href={`/mascotas/${id}/editar`}
                    className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4"
                  >
                    Completar datos
                  </Link>
                </>
              )}
            </p>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg">Alergias</h2>
            <p className="break-words">
              {alergias.length > 0
                ? alergias.map((a) => a.title).join(", ")
                : "No hay alergias anotadas."}
            </p>
          </div>
          <div>
            <h2 className="text-lg">Qué come</h2>
            <p className="break-words whitespace-pre-line">{mascota.diet_note ?? "Sin anotar."}</p>
          </div>
        </Card>

        {rol === "viewer" && (
          <p className="text-muted">Tienes acceso de solo lectura: puedes ver, pero no cambiar.</p>
        )}
      </div>
    </>
  );
}

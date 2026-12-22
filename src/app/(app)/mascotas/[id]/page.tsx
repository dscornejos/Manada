import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { Card, List } from "@/components/Card";
import { CollarHeader, type CollarColor } from "@/components/Collar";
import { FormMessage } from "@/components/FormMessage";
import {
  hoyDeLaPersona,
  leerMascota,
  leerPesos,
  leerRegistros,
} from "@/features/mascotas/datos";
import { edad, formatKg } from "@/features/mascotas/formato";
import { ESPECIES, puedeAgregar, SEXOS } from "@/features/mascotas/modelo";
import { Volver } from "@/features/mascotas/Volver";
import { formatFecha } from "@/lib/fechas";

export async function generateMetadata({ params }: PageProps<"/mascotas/[id]">): Promise<Metadata> {
  const { mascota } = await leerMascota((await params).id);
  return { title: mascota.name };
}

export default async function PaginaPerfil({ params }: PageProps<"/mascotas/[id]">) {
  const { id } = await params;
  const { mascota, fotoUrl, rol } = await leerMascota(id);
  const [registros, pesos, hoy] = await Promise.all([
    leerRegistros(id),
    leerPesos(id),
    hoyDeLaPersona(),
  ]);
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
    [
      "Esterilización",
      mascota.neutered === null ? "Sin anotar" : mascota.neutered ? "Sí" : "No",
    ],
  ];

  const secciones = [
    {
      href: `/mascotas/${id}/salud`,
      titulo: "Salud",
      detalle:
        registros.length === 0
          ? "Sin registros"
          : `${registros.length} ${registros.length === 1 ? "registro" : "registros"}`,
    },
    {
      href: `/mascotas/${id}/peso`,
      titulo: "Peso",
      detalle: pesos[0]
        ? `${formatKg(pesos[0].kg)} el ${formatFecha(pesos[0].weighed_on)}`
        : "Sin pesajes",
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
      <Volver href="/mascotas">Mascotas</Volver>
      <h1 className="sr-only">Perfil de {mascota.name}</h1>
      <div className="flex flex-col gap-6">
        <CollarHeader
          as="h2"
          nombre={mascota.name}
          color={mascota.collar_color as CollarColor}
          fotoUrl={fotoUrl}
        />

        {mascota.archived_at && (
          <FormMessage tono="info">{mascota.name} está en el archivo.</FormMessage>
        )}

        <Card>
          <dl className="grid grid-cols-2 gap-4">
            {datos.map(([nombre, valor]) => (
              <div key={nombre}>
                <dt className="text-sm text-muted">{nombre}</dt>
                <dd className="font-semibold break-words">{valor}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="flex flex-col gap-3">
          <div>
            <h3>Alergias</h3>
            <p className="break-words">
              {alergias.length > 0
                ? alergias.map((a) => a.title).join(", ")
                : "No hay alergias anotadas."}
            </p>
          </div>
          <div>
            <h3>Qué come</h3>
            <p className="break-words whitespace-pre-line">{mascota.diet_note ?? "Sin anotar."}</p>
          </div>
        </Card>

        <List>
          {secciones.map(({ href, titulo, detalle }) => (
            <li key={href}>
              <Link
                href={href}
                // La pantalla de personas llega con su parte; sin precarga no hay 404 antes.
                prefetch={href.endsWith("/personas") ? false : undefined}
                className="flex min-h-16 flex-col justify-center rounded-list px-4 py-3 hover:bg-ground/60"
              >
                <span className="font-semibold">{titulo}</span>
                <span className="text-sm text-muted">{detalle}</span>
              </Link>
            </li>
          ))}
        </List>

        {rol === "owner" && (
          <ButtonLink href={`/mascotas/${id}/editar`} variant="secondary">
            Editar perfil
          </ButtonLink>
        )}
        {rol === "viewer" && (
          <p className="text-muted">Tienes acceso de solo lectura: puedes ver, pero no cambiar.</p>
        )}
      </div>
    </>
  );
}

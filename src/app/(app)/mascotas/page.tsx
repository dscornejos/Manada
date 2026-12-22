import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { List } from "@/components/Card";
import { Collar, type CollarColor } from "@/components/Collar";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { hoyDeLaPersona, leerMascotas } from "@/features/mascotas/datos";
import { edad } from "@/features/mascotas/formato";
import { ESPECIES } from "@/features/mascotas/modelo";

export const metadata: Metadata = { title: "Mascotas" };

export default async function PaginaMascotas() {
  const [mascotas, hoy] = await Promise.all([leerMascotas(), hoyDeLaPersona()]);
  const activas = mascotas.filter((m) => !m.archived_at);
  const archivadas = mascotas.filter((m) => m.archived_at);
  const agregar = <ButtonLink href="/mascotas/nueva">Agregar mascota</ButtonLink>;

  function lista(grupo: typeof mascotas) {
    return (
      <List>
        {grupo.map((m) => (
          <li key={m.id}>
            <Link
              href={`/mascotas/${m.id}`}
              className="flex min-h-20 items-center gap-3 rounded-list px-4 py-3 hover:bg-ground/60"
            >
              <Collar
                nombre={m.name}
                color={m.collar_color as CollarColor}
                fotoUrl={m.fotoUrl}
              />
              <span aria-hidden="true" className="min-w-0 flex-1">
                <span className="block font-semibold">{m.name}</span>
                <span className="block text-sm text-muted">
                  {[ESPECIES[m.species], m.breed, m.birth_date && edad(m.birth_date, hoy)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </List>
    );
  }

  return (
    <>
      <PageHeader title="Mascotas" action={activas.length > 0 ? agregar : undefined} />
      {activas.length > 0 ? (
        lista(activas)
      ) : (
        <EmptyState title="Aún no hay mascotas" action={agregar}>
          Agrega a tu primera mascota. Si alguien ya la cuida en Manada, pídele un link de
          invitación.
        </EmptyState>
      )}
      {archivadas.length > 0 && (
        <section className="mt-8 flex flex-col gap-3">
          <h2>Archivadas</h2>
          {lista(archivadas)}
        </section>
      )}
    </>
  );
}

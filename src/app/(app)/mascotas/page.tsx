import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { CollarPuesto, type CollarColor } from "@/components/Collar";
import { EmptyState } from "@/components/EmptyState";
import { Icono } from "@/components/Icono";
import { PageHeader } from "@/components/PageHeader";
import { hoyDeLaPersona, leerMascotas } from "@/features/mascotas/datos";
import { edad } from "@/features/mascotas/formato";
import { ESPECIES } from "@/features/mascotas/modelo";

export const metadata: Metadata = { title: "Mascotas" };

export default async function PaginaMascotas() {
  const [mascotas, hoy] = await Promise.all([leerMascotas(), hoyDeLaPersona()]);
  const activas = mascotas.filter((m) => !m.archived_at);
  const archivadas = mascotas.filter((m) => m.archived_at);

  const tarjeta = (m: (typeof mascotas)[number]) => (
    <li key={m.id} className="flex">
      <Link
        href={`/mascotas/${m.id}`}
        className="flex w-full flex-col items-center overflow-clip rounded-list bg-surface pb-4 transition-transform active:scale-[0.98]"
      >
        <CollarPuesto nombre={m.name} color={m.collar_color as CollarColor} fotoUrl={m.fotoUrl} />
        <span className="mt-2 max-w-full px-3 text-center font-heading text-lg font-semibold break-words">
          {m.name}
        </span>
        <span className="max-w-full px-3 text-center text-sm break-words text-muted">
          {[m.breed ?? ESPECIES[m.species], m.birth_date && edad(m.birth_date, hoy)]
            .filter(Boolean)
            .join(", ")}
        </span>
      </Link>
    </li>
  );

  return (
    <>
      <PageHeader title="Mascotas" />
      {activas.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-3 sm:grid-cols-3">
          {activas.map(tarjeta)}
          <li className="flex">
            <Link
              href="/mascotas/nueva"
              className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-list border-2 border-dashed border-field px-3 text-center font-semibold active:bg-ink/5"
            >
              <Icono nombre="mas" className="size-7" />
              Agregar mascota
            </Link>
          </li>
        </ul>
      ) : (
        <EmptyState
          title="Aún no hay mascotas"
          action={<ButtonLink href="/mascotas/nueva">Agregar mascota</ButtonLink>}
        >
          Agrega a tu primera mascota. Si alguien ya la cuida en Manada, pídele un link de
          invitación.
        </EmptyState>
      )}
      {archivadas.length > 0 && (
        <section className="mt-8 flex flex-col gap-3">
          <h2>Archivadas</h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-3 sm:grid-cols-3">{archivadas.map(tarjeta)}</ul>
        </section>
      )}
    </>
  );
}

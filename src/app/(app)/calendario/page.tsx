import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calendario" };

export default async function PaginaCalendario() {
  await requireUser();

  return (
    <>
      <PageHeader title="Calendario" />
      <EmptyState title="Sin fechas por ahora">
        Aquí aparecerán vacunas, controles y rutinas, cada una con el color del collar de la mascota.
      </EmptyState>
    </>
  );
}

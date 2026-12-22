import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Hoy" };

export default async function PaginaHoy() {
  await requireUser();

  return (
    <>
      <PageHeader title="Hoy" />
      <EmptyState title="Nada por hacer todavía" action={<ButtonLink href="/mascotas">Ver mascotas</ButtonLink>}>
        Cuando tu familia tenga mascotas y rutinas, aquí verás qué toca hoy y quién ya lo hizo.
      </EmptyState>
    </>
  );
}

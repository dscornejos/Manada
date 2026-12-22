import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mascotas" };

export default async function PaginaMascotas() {
  await requireUser();

  return (
    <>
      <PageHeader title="Mascotas" />
      <EmptyState title="Aún no hay mascotas">
        Aquí estará cada integrante de la manada con su foto, su color de collar y sus datos.
      </EmptyState>
    </>
  );
}

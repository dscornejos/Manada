import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Gastos" };

export default async function PaginaGastos() {
  await requireUser();

  return (
    <>
      <PageHeader title="Gastos" />
      <EmptyState title="Sin gastos anotados">
        Aquí verás cuánto se gastó en comida, veterinario y lo demás, y quién lo pagó.
      </EmptyState>
    </>
  );
}

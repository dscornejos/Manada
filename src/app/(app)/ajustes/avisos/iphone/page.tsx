import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { GuiaIphone } from "@/features/avisos/GuiaIphone";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Instalar en iPhone" };

export default async function PaginaGuiaIphone() {
  await requireUser();
  return (
    <>
      <PageHeader volver={{ href: "/ajustes/avisos", texto: "Volver a Avisos" }} title="Instalar en iPhone" />
      <GuiaIphone />
    </>
  );
}

import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { leerContexto, leerPlanes } from "@/features/cuidados/datos";
import { ListaPlanes } from "@/features/cuidados/ListaPlanes";
import { BotonNuevo, SinCuidados, SinMascotas } from "@/features/cuidados/Vacios";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cuidados" };

export default async function PaginaCuidados() {
  await requireUser();
  const ctx = await leerContexto();
  const planes = await leerPlanes(ctx.mascotas.map((m) => m.id));

  return (
    <>
      <PageHeader volver={{ href: "/hoy", texto: "Volver al calendario" }} title="Cuidados" action={planes.length > 0 && <BotonNuevo ctx={ctx} />} />
      {ctx.mascotas.length === 0 ? (
        <SinMascotas />
      ) : planes.length === 0 ? (
        <SinCuidados ctx={ctx} />
      ) : (
        <ListaPlanes ctx={ctx} planes={planes} />
      )}
    </>
  );
}

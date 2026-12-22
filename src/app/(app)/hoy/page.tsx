import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Avisos } from "@/features/cuidados/Avisos";
import { leerContexto, leerHoy } from "@/features/cuidados/datos";
import { Hoy } from "@/features/cuidados/Hoy";
import { mayuscula } from "@/features/cuidados/textos";
import { BotonNuevo, SinCuidados, SinMascotas } from "@/features/cuidados/Vacios";
import { formatFecha } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Hoy" };

export default async function PaginaHoy() {
  await requireUser();
  const ctx = await leerContexto();
  const { hayPlanes, ...eventos } = await leerHoy(ctx);
  const fecha = formatFecha(ctx.hoy, { weekday: "long", day: "numeric", month: "long" });

  return (
    <Avisos>
      <PageHeader title="Hoy" action={hayPlanes && <BotonNuevo ctx={ctx} />} />
      {ctx.mascotas.length === 0 ? (
        <SinMascotas />
      ) : !hayPlanes ? (
        <SinCuidados ctx={ctx} />
      ) : (
        <>
          <p className="-mt-4 mb-6 text-muted">{mayuscula(fecha.replace(",", ""))}</p>
          <Hoy ctx={ctx} {...eventos} />
          <p className="mt-8">
            <Link href="/cuidados" className="inline-flex min-h-11 items-center underline underline-offset-4">
              Ver todos los cuidados
            </Link>
          </p>
        </>
      )}
    </Avisos>
  );
}

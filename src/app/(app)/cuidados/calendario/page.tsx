import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { ElegirParaCalendario } from "@/features/cuidados/ElegirParaCalendario";
import { leerParaCalendario } from "@/features/cuidados/calendarioDatos";
import { opcionesDeCalendario } from "@/features/cuidados/opcionesCalendario";
import { SinCuidados, SinMascotas } from "@/features/cuidados/Vacios";
import { leerContexto } from "@/features/cuidados/datos";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Al calendario de tu celular" };

export default async function PaginaAlCalendario({ searchParams }: PageProps<"/cuidados/calendario">) {
  await requireUser();
  const [{ cuidados, horaDeAviso }, ctx, { cuidado }] = await Promise.all([
    leerParaCalendario(),
    leerContexto(),
    searchParams,
  ]);
  // Desde un cuidado, viene elegido solo ese.
  const uno = cuidados.find((c) => c.plan.id === cuidado)?.plan.id;

  return (
    <>
      <PageHeader
        volver={
          uno
            ? { href: `/cuidados/${uno}`, texto: "Volver al cuidado" }
            : { href: "/cuidados", texto: "Volver a todos los cuidados" }
        }
        title="Al calendario de tu celular"
      />
      {!ctx.mascotas.length ? (
        <SinMascotas />
      ) : !cuidados.length ? (
        <SinCuidados ctx={ctx} />
      ) : (
        <ElegirParaCalendario
          zona={ctx.timezone}
          grupos={opcionesDeCalendario(cuidados, ctx, horaDeAviso, uno)}
        />
      )}
    </>
  );
}

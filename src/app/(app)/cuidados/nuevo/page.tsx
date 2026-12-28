import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { leerContexto, puedeEditar } from "@/features/cuidados/datos";
import { FormularioCuidado } from "@/features/cuidados/FormularioCuidado";
import { diaValido } from "@/features/cuidados/mes";
import { ETIQUETA_TIPO, type TipoCuidado } from "@/features/cuidados/plantillas";
import { SinMascotas } from "@/features/cuidados/Vacios";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nuevo cuidado" };

/** `?mascota=`, `?fecha=` y `?tipo=` llegan elegidos desde el calendario. */
export default async function PaginaNuevoCuidado({ searchParams }: PageProps<"/cuidados/nuevo">) {
  await requireUser();
  const [ctx, query] = await Promise.all([leerContexto(), searchParams]);
  const mascotas = ctx.mascotas.filter(puedeEditar);

  // Quien solo mira no tiene nada que hacer aquí.
  if (ctx.mascotas.length && !mascotas.length) redirect("/hoy");
  const elegida = mascotas.find((m) => m.id === query.mascota) ?? (mascotas.length === 1 ? mascotas[0] : null);
  const fecha = diaValido(query.fecha);
  const tipo =
    typeof query.tipo === "string" && Object.hasOwn(ETIQUETA_TIPO, query.tipo)
      ? (query.tipo as TipoCuidado)
      : "";

  return (
    <>
      <PageHeader volver={{ href: fecha ? `/hoy?dia=${fecha}` : "/hoy", texto: "Volver al calendario" }} title="Nuevo cuidado" />
      {mascotas.length === 0 ? (
        <SinMascotas />
      ) : (
        <FormularioCuidado
          mascotas={mascotas.map(({ id, nombre, color, fotoUrl, cuidadores }) => ({
            id,
            nombre,
            color,
            fotoUrl,
            cuidadores,
          }))}
          cancelar={fecha ? `/hoy?dia=${fecha}` : "/hoy"}
          volverAlDia={fecha !== null}
          inicial={{
            pet_id: elegida?.id ?? "",
            kind: tipo,
            title: tipo && tipo !== "other" ? ETIQUETA_TIPO[tipo] : "",
            note: "",
            starts_on: fecha ?? ctx.hoy,
            times: [],
            repite: "no",
            repeat_every: "1",
            repeat_unit: "month",
            repeat_from: "scheduled",
            ends_on: "",
            remind_days_before: [0],
            assigned_to: "",
          }}
        />
      )}
    </>
  );
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { esquemaGasto } from "@/features/gastos/logica";
import { esquemaRegistro } from "@/features/mascotas/modelo";
import { formatSoles } from "@/lib/moneda";
import { requireUser } from "@/lib/supabase/server";
import { leerContexto, leerEvento } from "./datos";

export type CampoVacuna = "title" | "occurred_on" | "monto" | "pagador";
export type EstadoVacuna = {
  ok: boolean;
  mensaje?: string;
  errores?: Partial<Record<CampoVacuna, string>>;
};

const NO_SE_PUDO = "No pudimos guardar la vacuna. Inténtalo otra vez.";

/**
 * Guarda en Salud una vacuna marcada y, si llega un monto, su costo en Gastos.
 * Se puede repetir sin duplicar: así se reintenta si falló solo el costo.
 */
export async function guardarVacuna(eventoId: string, formData: FormData): Promise<EstadoVacuna> {
  const { supabase } = await requireUser();
  if (!z.uuid().safeParse(eventoId).success) return { ok: false, mensaje: NO_SE_PUDO };
  const [evento, { hoy }] = await Promise.all([leerEvento(eventoId), leerContexto()]);
  if (evento?.status !== "done" || evento.plan.kind !== "vaccine") {
    return { ok: false, mensaje: "Esta vacuna ya no está marcada como hecha. Actualiza la página." };
  }

  const texto = (campo: CampoVacuna) => String(formData.get(campo) ?? "").trim();
  const registro = esquemaRegistro(hoy).safeParse({
    kind: "vaccine",
    title: texto("title"),
    occurred_on: texto("occurred_on"),
    note: "",
  });
  const errores: EstadoVacuna["errores"] = {};
  for (const { path, message } of registro.error?.issues ?? []) {
    errores[path[0] as CampoVacuna] ??= message;
  }
  // En Salud la fecha es opcional, pero aquí se sabe cuándo fue.
  if (registro.data?.occurred_on === null) errores.occurred_on = "Elige la fecha.";

  const costo = texto("monto")
    ? esquemaGasto(hoy)
        .pick({ monto: true, pagador: true })
        .safeParse({ monto: texto("monto"), pagador: texto("pagador") })
    : null;
  for (const { path, message } of costo?.error?.issues ?? []) {
    errores[path[0] as CampoVacuna] ??= message;
  }
  if (costo?.data?.pagador === null) errores.pagador = "Elige quién pagó.";
  if (costo && !errores.occurred_on && texto("occurred_on") < "2000-01-01") {
    errores.occurred_on = "Para anotar el costo, elige una fecha desde el año 2000.";
  }
  if (!registro.success || Object.keys(errores).length) return { ok: false, errores };

  const { title, occurred_on } = registro.data;
  const yaEsta = await supabase
    .from("health_records")
    .select("id")
    .eq("pet_id", evento.pet_id)
    .eq("kind", "vaccine")
    .eq("title", title)
    .eq("occurred_on", occurred_on!)
    .limit(1);
  if (yaEsta.error) return falla(yaEsta.error);
  if (!yaEsta.data.length) {
    const { error } = await supabase
      .from("health_records")
      .insert({ pet_id: evento.pet_id, kind: "vaccine", title, occurred_on });
    if (error) return falla(error);
  }

  let mensaje = "Guardada en Salud.";
  if (costo?.data) {
    const { monto, pagador } = costo.data;
    const anotado = await supabase
      .from("expenses")
      .select("id")
      .eq("care_event_id", eventoId)
      .limit(1);
    const { error } = anotado.error
      ? anotado
      : anotado.data.length
        ? { error: null }
        : await supabase.from("expenses").insert({
            pet_id: evento.pet_id,
            care_event_id: eventoId,
            amount: monto,
            category: "vet",
            spent_on: occurred_on!,
            paid_by: pagador,
            note: title,
          });
    if (error) {
      revalidatePath("/", "layout");
      if (error.message === "payer_not_member") {
        return {
          ok: false,
          errores: { pagador: "Esa persona ya no cuida a esta mascota. Elige a otra." },
        };
      }
      console.error("No se pudo anotar el costo de la vacuna:", error.message);
      return {
        ok: false,
        mensaje: "La vacuna quedó en Salud, pero no pudimos anotar el costo. Inténtalo otra vez.",
      };
    }
    mensaje = anotado.data?.length
      ? "Guardada en Salud. Su costo ya estaba en Gastos."
      : `Guardada en Salud, con ${formatSoles(monto)} en Gastos.`;
  }

  revalidatePath("/", "layout");
  return { ok: true, mensaje };
}

function falla(error: { code?: string; message: string }): EstadoVacuna {
  console.error("No se pudo guardar la vacuna:", error.code, error.message);
  return {
    ok: false,
    mensaje:
      error.code === "42501"
        ? "Tu rol ya no permite agregar registros. Pide ayuda a un dueño de la mascota."
        : NO_SE_PUDO,
  };
}

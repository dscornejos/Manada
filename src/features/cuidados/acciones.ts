"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { leerContexto, leerEvento } from "./datos";
import { erroresPorCampo, leerPlan, type ErroresPlan } from "./esquema";
import { mensajeDeError, SIN_PERMISO } from "./errores";
import { detalleEvento } from "./textos";
import { vacunaPorGuardar, type VacunaPorGuardar } from "./vacuna";

export type Resultado = {
  ok: boolean;
  mensaje: string;
  /** Al marcar una vacuna: se ofrece guardarla en Salud. */
  vacuna?: VacunaPorGuardar;
  /** Los que acaban de cambiar, para deshacerlos desde el aviso. */
  deshacer?: string[];
  /** El aviso no se cierra solo: lleva algo que la persona escribió. */
  fijo?: boolean;
  /** Lo marcó esta persona ahora mismo: la lista ofrece deshacerlo. */
  recien?: boolean;
};
export type EstadoPlan = { error?: string; errores?: ErroresPlan };

const uuid = z.uuid();
const NO_EXISTE: Resultado = { ok: false, mensaje: "Este cuidado ya no existe. Actualiza la página." };
const TODO = ["/", "layout"] as const;

function registrar(que: string, error: { code?: string; message: string }): Resultado {
  console.error(`No se pudo ${que}:`, error.code, error.message);
  return { ok: false, mensaje: mensajeDeError(error) };
}

const entradaMarcar = z.object({
  id: uuid,
  estado: z.enum(["done", "skipped"]),
  nota: z.string().trim().max(1000).optional(),
});

export async function marcarEvento(entrada: z.input<typeof entradaMarcar>): Promise<Resultado> {
  const { usuario, supabase } = await requireUser();
  const datos = entradaMarcar.safeParse(entrada);
  if (!datos.success) return { ok: false, mensaje: "Revisa la nota: usa 1000 caracteres como máximo." };
  const { id, estado, nota } = datos.data;

  const { data, error } = await supabase.rpc("complete_care_event", {
    p_event_id: id,
    p_status: estado,
    p_note: nota || undefined,
  });
  if (error) return registrar("marcar el cuidado", error);
  revalidatePath(...TODO);

  // La base devuelve cómo quedó: si otra persona llegó antes, se cuenta quién fue.
  if (data.done_by !== usuario.id || data.status !== estado) {
    const mensaje = `Ya estaba marcado. ${detalleEvento(data, await leerContexto())}`;
    if (!nota) return { ok: true, mensaje };
    return {
      ok: true,
      fijo: true,
      mensaje: `${mensaje.replace(/\.$/, "")}. Tu nota no se guardó: «${nota}». Cópiala si quieres contarla.`,
    };
  }
  if (estado === "skipped") return { ok: true, mensaje: "Omitido esta vez." };
  return { ok: true, recien: true, mensaje: "Marcado como hecho.", vacuna: await ofrecerVacuna(id) };
}

/** El cuidado ya quedó marcado: si esto falla, solo se deja de ofrecer. */
async function ofrecerVacuna(id: string) {
  try {
    const [evento, ctx] = await Promise.all([leerEvento(id), leerContexto()]);
    return (evento && (await vacunaPorGuardar(evento, ctx))) ?? undefined;
  } catch (error) {
    console.error("No se pudo ofrecer guardar la vacuna:", error);
  }
}

export async function reabrirEvento(id: string): Promise<Resultado> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return NO_EXISTE;
  const { error } = await supabase.rpc("reopen_care_event", { p_event_id: id });
  if (error) return registrar("deshacer el cuidado", error);
  revalidatePath(...TODO);
  return { ok: true, mensaje: "Volvió a quedar pendiente." };
}

/** Cambia el responsable de una sola vez, sin tocar el plan. */
export async function asignarEvento(id: string, persona: string | null): Promise<Resultado> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success || !uuid.nullable().safeParse(persona).success) return NO_EXISTE;
  const { data, error } = await supabase
    .from("care_events")
    .update({ assigned_to: persona })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) return registrar("cambiar el responsable", error);
  revalidatePath(...TODO);
  if (!data.length) {
    return { ok: false, mensaje: "No se cambió: el cuidado ya está marcado o tu rol no lo permite." };
  }
  return { ok: true, mensaje: "Responsable cambiado solo por esta vez." };
}

/** Crea un plan (con `pet_id` en el formulario) o guarda los cambios de `planId`. */
export async function guardarPlan(
  planId: string | null,
  _anterior: EstadoPlan,
  formData: FormData,
): Promise<EstadoPlan> {
  const { supabase } = await requireUser();
  const plan = leerPlan(formData);
  const mascota = uuid.safeParse(formData.get("pet_id"));
  const errores: ErroresPlan = plan.success ? {} : erroresPorCampo(plan.error);
  if (!planId && !mascota.success) errores.pet_id = "Elige una mascota.";
  if (!plan.success || errores.pet_id) return { error: "Revisa los campos marcados.", errores };

  let id = planId;
  if (planId) {
    if (!uuid.safeParse(planId).success) return { error: NO_EXISTE.mensaje };
    const { data, error } = await supabase
      .from("care_plans")
      .update(plan.data)
      .eq("id", planId)
      .select("id");
    if (error) return { error: registrar("guardar el plan", error).mensaje };
    if (!data.length) return { error: SIN_PERMISO };
  } else {
    const { data, error } = await supabase
      .from("care_plans")
      .insert({ ...plan.data, pet_id: mascota.data! })
      .select("id")
      .single();
    if (error) return { error: registrar("crear el plan", error).mensaje };
    id = data.id;
  }

  revalidatePath(...TODO);
  // Reemplaza el formulario: "atrás" no debe volver a uno ya enviado.
  if (!planId && formData.get("volver") === "calendario") {
    redirect(`/hoy?dia=${plan.data.starts_on}`, RedirectType.replace);
  }
  redirect(`/cuidados/${id}`, RedirectType.replace);
}

/** Terminar conserva el historial; reanudar vuelve a crear lo que toca. */
export async function cambiarActivo(id: string, activo: boolean): Promise<Resultado> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return NO_EXISTE;
  const { data, error } = await supabase
    .from("care_plans")
    .update({ active: activo === true })
    .eq("id", id)
    .select("id");
  if (error) return registrar("cambiar el plan", error);
  if (!data.length) return { ok: false, mensaje: SIN_PERMISO };
  revalidatePath(...TODO);
  return { ok: true, mensaje: activo ? "Cuidado reanudado." : "Cuidado terminado. Su historial se conserva." };
}

export async function borrarPlan(id: string): Promise<Resultado> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return NO_EXISTE;
  const { data, error } = await supabase.from("care_plans").delete().eq("id", id).select("id");
  if (error) return registrar("borrar el plan", error);
  if (!data.length) return { ok: false, mensaje: "Solo un dueño de la mascota puede borrar un cuidado." };
  revalidatePath(...TODO);
  redirect("/cuidados", RedirectType.replace);
}

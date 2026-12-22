"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { rutaSegura } from "@/lib/rutas";
import { requireUser } from "@/lib/supabase/server";
import { esquemaNombre } from "./perfil";

export type EstadoNombre = { error?: string; ok?: boolean; valor?: string };

async function guardar(formData: FormData): Promise<EstadoNombre> {
  const { usuario, supabase } = await requireUser();
  const valor = String(formData.get("nombre") ?? "");
  const nombre = esquemaNombre.safeParse(valor);
  if (!nombre.success) return { error: nombre.error.issues[0].message, valor };

  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: nombre.data })
    .eq("id", usuario.id)
    .select("id");

  if (error || !data?.length) {
    console.error("No se pudo guardar el nombre:", error?.message ?? "sin fila de perfil");
    return { error: "No pudimos guardar tu nombre. Inténtalo otra vez.", valor };
  }

  revalidatePath("/", "layout");
  return { ok: true, valor: nombre.data };
}

export async function guardarNombre(_anterior: EstadoNombre, formData: FormData) {
  return guardar(formData);
}

export async function guardarNombreYSeguir(_anterior: EstadoNombre, formData: FormData) {
  const estado = await guardar(formData);
  if (estado.ok) redirect(rutaSegura(formData.get("next")));
  return estado;
}

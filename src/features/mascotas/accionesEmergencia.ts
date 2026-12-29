"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { CAMPOS_EMERGENCIA, esquemaEmergencia } from "./emergencia";
import { erroresPorCampo, leerCampos, type Estado } from "./modelo";

export async function guardarEmergencia(petId: string, formData: FormData): Promise<Estado> {
  const { supabase } = await requireUser();
  const SOLO_DUENO = "Solo un dueño puede cambiar esta ficha. Pídele que lo haga por ti.";
  if (!z.guid().safeParse(petId).success) return { mensaje: SOLO_DUENO };
  const datos = esquemaEmergencia.safeParse(leerCampos(formData, [...CAMPOS_EMERGENCIA]));
  if (!datos.success) return { errores: erroresPorCampo(datos.error) };

  const { data, error } = await supabase
    .from("pets")
    .update(datos.data)
    .eq("id", petId)
    .select("id");
  if (error) {
    console.error("No se pudo guardar la ficha de emergencia:", error.code, error.message);
    return { mensaje: "No pudimos guardar. Revisa tu conexión e inténtalo otra vez." };
  }
  if (!data.length) return { mensaje: SOLO_DUENO };

  revalidatePath(`/mascotas/${petId}`, "layout");
  return { ok: true, ir: `/mascotas/${petId}/emergencia` };
}

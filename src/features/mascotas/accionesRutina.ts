"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { diaYHora } from "@/features/cuidados/textos";
import type { Estado } from "./modelo";
import { leerRutina } from "./rutina";

const NO_SE_PUDO = "No pudimos guardar. Revisa tu conexión e inténtalo otra vez.";
const SIN_PERMISO = "No pudimos hacer el cambio. Puede que tu rol ya no lo permita.";

/** Crea un plan diario por cada cuidado elegido. Lo que ya está en su calendario no se repite. */
export async function guardarRutina(petId: string, alta: boolean, formData: FormData): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(petId).success) return { mensaje: SIN_PERMISO };

  const [mascota, activos] = await Promise.all([
    supabase.from("pets").select("species").eq("id", petId).maybeSingle(),
    supabase.from("care_plans").select("title").eq("pet_id", petId).eq("active", true),
  ]);
  if (mascota.error || activos.error || !mascota.data) {
    console.error("No se pudo leer la mascota:", (mascota.error ?? activos.error)?.message);
    return { mensaje: NO_SE_PUDO };
  }

  // La base genera los cuidados con el día de Lima.
  const { dia, hora } = diaYHora(new Date().toISOString(), "America/Lima");
  const { planes, errores } = leerRutina(formData, mascota.data.species, { hoy: dia, hora });
  if (Object.keys(errores).length > 0) return { errores };
  if (planes.length === 0) return { mensaje: "Elige al menos un cuidado, o hazlo después." };

  const puestos = new Set(activos.data.map((p) => p.title));
  const nuevos = planes
    .filter((p) => !puestos.has(p.title))
    .map((p) => ({ ...p, pet_id: petId, repeat_every: 1, repeat_unit: "day" as const }));
  if (nuevos.length > 0) {
    const { error } = await supabase.from("care_plans").insert(nuevos);
    if (error) {
      console.error("No se pudo guardar la rutina:", error.code, error.message);
      return { mensaje: error.code === "42501" ? SIN_PERMISO : NO_SE_PUDO };
    }
  }
  revalidatePath("/", "layout");
  return { ok: true, ir: alta ? `/mascotas/${petId}/plantillas?alta=1` : "/hoy" };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { quitarArchivos } from "@/features/mascotas/limpieza";
import { erroresPorCampo, esRutaDeMascota, leerCampos, type Estado } from "@/features/mascotas/modelo";
import { requireUser } from "@/lib/supabase/server";
import { ahoraDeLaPersona } from "./datos";
import { esquemaSintoma } from "./modelo";

const NO_SE_PUDO = "No pudimos guardar. Revisa tu conexión e inténtalo otra vez.";
const SIN_PERMISO = "No pudimos hacer el cambio. Puede que tu rol ya no lo permita.";

const esId = (valor: unknown): valor is string => z.guid().safeParse(valor).success;

/** Sin permiso, insertar da el error 42501; cambiar y borrar afectan cero filas. */
function falla(que: string, error: { code?: string; message: string } | null): Estado {
  console.error(que, error?.message ?? "sin filas afectadas");
  return { mensaje: !error || error.code === "42501" ? SIN_PERMISO : NO_SE_PUDO };
}

/** Crea (`sintomaId` null) o cambia un síntoma. La foto ya se subió desde el navegador. */
export async function guardarSintoma(
  petId: string,
  sintomaId: string | null,
  formData: FormData,
): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId)) return { errores: { pet_id: "Elige una mascota." } };
  if (sintomaId !== null && !esId(sintomaId)) return { mensaje: SIN_PERMISO };
  const datos = esquemaSintoma(await ahoraDeLaPersona()).safeParse(
    leerCampos(formData, ["kind", "title", "occurred_on", "occurred_at", "note"]),
  );
  if (!datos.success) return { errores: erroresPorCampo(datos.error) };

  const nueva = String(formData.get("photo_path") ?? "");
  if (nueva && (!esRutaDeMascota(nueva, petId) || nueva.endsWith(".pdf"))) {
    return { mensaje: NO_SE_PUDO };
  }

  if (sintomaId === null) {
    const { error } = await supabase
      .from("symptoms")
      .insert({ ...datos.data, pet_id: petId, photo_path: nueva || null });
    if (error) return falla("No se pudo anotar el síntoma:", error);
  } else {
    const cambiaFoto = nueva !== "" || formData.get("quitar_foto") === "on";
    const antes = await supabase
      .from("symptoms")
      .select("photo_path")
      .eq("id", sintomaId)
      .maybeSingle();
    const { data, error } = await supabase
      .from("symptoms")
      .update({ ...datos.data, ...(cambiaFoto && { photo_path: nueva || null }) })
      .eq("id", sintomaId)
      .eq("pet_id", petId)
      .select("id");
    if (error || !data.length) return falla("No se pudo cambiar el síntoma:", error);
    if (cambiaFoto) await quitarArchivos(supabase, petId, [antes.data?.photo_path]);
  }

  revalidatePath("/", "layout");
  return { ok: true, ir: `/mascotas/${petId}/sintomas` };
}

export async function borrarSintoma(petId: string, sintomaId: string): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId) || !esId(sintomaId)) return { mensaje: SIN_PERMISO };
  const { data, error } = await supabase
    .from("symptoms")
    .delete()
    .eq("id", sintomaId)
    .eq("pet_id", petId)
    .select("photo_path");
  if (error || !data.length) return falla("No se pudo borrar el síntoma:", error);
  await quitarArchivos(supabase, petId, [data[0].photo_path]);
  revalidatePath("/", "layout");
  return { ok: true, ir: `/mascotas/${petId}/sintomas` };
}

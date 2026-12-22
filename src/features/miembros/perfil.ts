import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const esquemaNombre = z
  .string()
  .trim()
  .min(1, "Escribe tu nombre.")
  .max(80, "Usa 80 caracteres como máximo.");

export type Perfil = { display_name: string };

/** null si no se pudo leer (queda registrado) o si no existe la fila. */
export const leerPerfil = cache(async (id: string): Promise<Perfil | null> => {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", id)
    .maybeSingle<Perfil>();

  if (error) console.error("No se pudo leer el perfil:", error.code, error.message);
  return data;
});

/** true solo cuando sabemos que la persona aún no puso su nombre. */
export function faltaNombre(perfil: Perfil | null) {
  return perfil !== null && perfil.display_name.trim() === "";
}

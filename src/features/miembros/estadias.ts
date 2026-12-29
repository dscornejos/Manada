import { cache } from "react";
import { requireUser } from "@/lib/supabase/server";
import { plazoDe, type Plazo } from "./roles";

export type Estadia = Plazo & { petId: string; mascota: string; hoy: string };

/** Mis accesos por unos días: los de ahora, los que vienen y los que terminaron hace una semana o menos. */
export const leerEstadias = cache(async (): Promise<Estadia[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_stays");
  // Es un aviso: si falla, las mascotas y los cuidados se siguen viendo.
  if (error) {
    console.error("No se pudieron leer los accesos por unos días:", error.message);
    return [];
  }
  return data.flatMap((e) => {
    const plazo = plazoDe(e);
    return plazo ? [{ ...plazo, petId: e.pet_id, mascota: e.pet_name, hoy: e.today }] : [];
  });
});

/** Las indicaciones que los dueños me dejaron para esta mascota. */
export async function leerIndicaciones(petId: string): Promise<string | null> {
  const { usuario, supabase } = await requireUser();
  const { data, error } = await supabase
    .from("house_notes")
    .select("body")
    .eq("pet_id", petId)
    .eq("user_id", usuario.id)
    .maybeSingle();
  if (error) throw new Error(`No se pudieron leer las indicaciones: ${error.message}`);
  return data?.body ?? null;
}

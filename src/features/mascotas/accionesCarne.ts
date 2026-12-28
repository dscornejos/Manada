"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import type { Estado } from "./modelo";

const NO_SE_PUDO = "No pudimos hacer el cambio. Inténtalo otra vez.";
const SOLO_DUENO = "Solo un dueño puede hacer esto. Pídele que lo haga por ti.";

export async function activarCarne(petId: string): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(petId).success) return { mensaje: NO_SE_PUDO };
  const { error } = await supabase.rpc("create_pet_card", { p_pet_id: petId });
  if (error) {
    console.error("No se pudo activar el carné:", error.code, error.message);
    return { mensaje: error.code === "42501" ? SOLO_DUENO : NO_SE_PUDO };
  }
  revalidatePath(`/mascotas/${petId}/carne`);
  return { ok: true };
}

export async function desactivarCarne(petId: string): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(petId).success) return { mensaje: NO_SE_PUDO };
  const { error } = await supabase.from("pet_cards").delete().eq("pet_id", petId);
  // Si otro dueño lo desactivó antes, el resultado es el mismo: lo que importa es que no quede.
  const queda = await supabase.from("pet_cards").select("pet_id").eq("pet_id", petId);
  if (error || queda.error) {
    console.error("No se pudo desactivar el carné:", (error ?? queda.error)!.message);
    return { mensaje: NO_SE_PUDO };
  }
  if (queda.data.length) return { mensaje: SOLO_DUENO };
  revalidatePath(`/mascotas/${petId}/carne`);
  return { ok: true };
}

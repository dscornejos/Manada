"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";

export async function cerrarSesion() {
  const { supabase } = await requireUser();
  // "local": cierra solo este equipo, no los demás.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("Error al cerrar sesión:", error.message);
  // Vacía las pantallas que el navegador tenía a mano: quien entre después no debe verlas.
  revalidatePath("/", "layout");
  redirect("/");
}

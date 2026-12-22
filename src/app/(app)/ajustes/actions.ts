"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";

export async function cerrarSesion() {
  const { supabase } = await requireUser();
  // "local": cierra solo este equipo, no los demás.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("Error al cerrar sesión:", error.message);
  redirect("/");
}

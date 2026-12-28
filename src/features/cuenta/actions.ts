"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { borrarMascota } from "@/features/mascotas/actions";
import { requireUser } from "@/lib/supabase/server";
import { leerReparto } from "./datos";
import { confirma, nombres, PALABRA, type Mascota } from "./logica";

export type Estado = { error?: string; campo?: string };

const REINTENTA = "No pudimos borrar tu cuenta. Inténtalo otra vez.";
const faltaDueno = (mascotas: Mascota[]) =>
  `Eres la única persona dueña de ${nombres(mascotas)}. Haz dueño a otra persona antes de borrar tu cuenta.`;

export async function borrarCuenta(_: Estado, formData: FormData): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!confirma(formData.get("confirmacion"))) {
    return { campo: `Escribe ${PALABRA} para confirmar.` };
  }

  try {
    let reparto = await leerReparto();
    if (reparto.faltaDueno.length) return { error: faltaDueno(reparto.faltaDueno) };

    if (reparto.seBorran.length) {
      // Sin links pendientes nadie se une a una mascota que está por borrarse.
      const { error } = await supabase
        .from("pet_invitations")
        .update({ revoked_at: new Date().toISOString() })
        .in("pet_id", reparto.seBorran.map((m) => m.id))
        .is("accepted_at", null)
        .is("revoked_at", null);
      if (error) throw new Error(error.message);
      reparto = await leerReparto();
      if (reparto.faltaDueno.length) return { error: faltaDueno(reparto.faltaDueno) };
    }

    // Se lleva también las fotos y los adjuntos, que la base no puede borrar.
    for (const mascota of reparto.seBorran) {
      const { ok } = await borrarMascota(mascota.id);
      if (!ok) return { error: `No pudimos borrar a ${mascota.nombre}. Inténtalo otra vez.` };
    }

    const { error } = await supabase.rpc("delete_my_account");
    if (error?.message === "last_owner") {
      return { error: faltaDueno((await leerReparto()).faltaDueno) };
    }
    if (error) throw new Error(error.message);
  } catch (causa) {
    console.error("No se pudo borrar la cuenta:", (causa as Error).message);
    return { error: REINTENTA };
  }

  // La cuenta ya no existe; esto limpia la sesión de este navegador.
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/cuenta-borrada");
}

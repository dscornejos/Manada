import { cache } from "react";
import { z } from "zod";
import type { CollarColor } from "@/components/Collar";
import { formatFecha, hoyEn } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";
import { nombreVisible, ordenarPersonas, type Rol } from "./roles";

export type Persona = { id: string; nombre: string; rol: Rol; soyYo: boolean };
export type InvitacionPendiente = { id: string; rol: Rol; vence: string };
export type DatosPersonas = {
  mascota: { id: string; nombre: string; color: CollarColor; fotoUrl: string | null };
  miRol: Rol;
  personas: Persona[];
  /** Solo los dueños las ven; para los demás llega vacía. */
  pendientes: InvitacionPendiente[];
};

/** null si la mascota no existe o la persona no es miembro. Lanza si falla la consulta. */
export const leerPersonas = cache(async (petId: string): Promise<DatosPersonas | null> => {
  const { usuario, supabase } = await requireUser();
  if (!z.uuid().safeParse(petId).success) return null;

  const [mascota, miembros, invitaciones] = await Promise.all([
    supabase.from("pets").select("id, name, collar_color, photo_path").eq("id", petId).maybeSingle(),
    supabase
      .from("pet_members")
      .select("user_id, role, profiles(display_name, timezone)")
      .eq("pet_id", petId),
    supabase
      .from("pet_invitations")
      .select("id, role, expires_at")
      .eq("pet_id", petId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
  ]);

  const error = mascota.error ?? miembros.error ?? invitaciones.error;
  if (error) throw new Error(`No se pudieron leer las personas: ${error.message}`);

  const yo = miembros.data?.find((m) => m.user_id === usuario.id);
  if (!mascota.data || !yo) return null;

  let fotoUrl: string | null = null;
  if (mascota.data.photo_path) {
    const firma = await supabase.storage
      .from("pets")
      .createSignedUrl(mascota.data.photo_path, 3600);
    // Sin foto la pantalla igual sirve: queda la inicial.
    if (firma.error) console.error("No se pudo firmar la foto:", firma.error.message);
    fotoUrl = firma.data?.signedUrl ?? null;
  }

  const zona = yo.profiles?.timezone ?? "America/Lima";
  return {
    mascota: {
      id: mascota.data.id,
      nombre: mascota.data.name,
      color: mascota.data.collar_color as CollarColor,
      fotoUrl,
    },
    miRol: yo.role,
    personas: ordenarPersonas(
      (miembros.data ?? []).map((m) => ({
        id: m.user_id,
        nombre: nombreVisible(m.profiles?.display_name),
        rol: m.role,
        soyYo: m.user_id === usuario.id,
      })),
    ),
    pendientes: (invitaciones.data ?? []).map((i) => ({
      id: i.id,
      rol: i.role,
      vence: formatFecha(hoyEn(zona, new Date(i.expires_at)), { day: "numeric", month: "long" }),
    })),
  };
});

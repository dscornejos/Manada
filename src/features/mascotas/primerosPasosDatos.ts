import { cookies } from "next/headers";
import { hoyEn } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";
import { hoyDeLaPersona } from "./datos";
import { armarGuia, type Guia } from "./primerosPasos";

export const COOKIE_GUIA = "guia-oculta";

/** Las mascotas cuya guía se ocultó en este dispositivo. */
export async function guiasOcultas() {
  const valor = (await cookies()).get(COOKIE_GUIA)?.value;
  return valor ? valor.split(".") : [];
}

type Mascota = { id: string; name: string; created_at: string };

/** La guía de una mascota, para su dueño. null si ya no hace falta o la ocultó. */
export async function leerGuia(mascota: Mascota): Promise<Guia | null> {
  if ((await guiasOcultas()).includes(mascota.id)) return null;
  const { supabase } = await requireUser();
  const hoy = await hoyDeLaPersona();
  const pendientes = () =>
    supabase
      .from("care_events")
      .select("id, due_on, plan:care_plans!inner(title, active)")
      .eq("pet_id", mascota.id)
      .eq("status", "pending")
      .eq("plan.active", true);

  const [planes, marcados, miembros, invitaciones, hastaHoy, despues] = await Promise.all([
    supabase.from("care_plans").select("id").eq("pet_id", mascota.id).eq("active", true).limit(1),
    supabase
      .from("care_events")
      .select("id")
      .eq("pet_id", mascota.id)
      .neq("status", "pending")
      .limit(1),
    supabase.from("pet_members").select("user_id").eq("pet_id", mascota.id).limit(2),
    supabase
      .from("pet_invitations")
      .select("id")
      .eq("pet_id", mascota.id)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .limit(1),
    pendientes().lte("due_on", hoy).order("due_on", { ascending: false }).order("due_time").limit(1),
    pendientes().gt("due_on", hoy).order("due_on").order("due_time").limit(1),
  ]);
  const error = [planes, marcados, miembros, invitaciones, hastaHoy, despues].find((r) => r.error)?.error;
  if (error) {
    // La guía es una ayuda: si no se puede leer, la pantalla sigue sin ella.
    console.error("No se pudo leer la guía:", error.message);
    return null;
  }

  const evento = hastaHoy.data![0] ?? despues.data![0];
  return armarGuia(
    {
      petId: mascota.id,
      creada: hoyEn("America/Lima", new Date(mascota.created_at)),
      tieneCuidados: planes.data!.length > 0,
      yaMarco: marcados.data!.length > 0,
      yaInvito: miembros.data!.length > 1 || invitaciones.data!.length > 0,
      toca: evento ? { id: evento.id, titulo: evento.plan.title, fecha: evento.due_on } : null,
    },
    hoy,
  );
}

/** En Hoy cabe una sola guía: la de la última mascota que agregó la persona. */
export async function leerGuiaReciente(propias: string[]) {
  if (!propias.length) return null;
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("pets")
    .select("id, name, created_at")
    .in("id", propias)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) console.error("No se pudo leer la última mascota:", error.message);
  const mascota = data?.[0];
  const guia = mascota && (await leerGuia(mascota));
  return guia ? { mascota, guia } : null;
}

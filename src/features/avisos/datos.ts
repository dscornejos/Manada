import { formatFecha, hoyEn } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";
import { leerConfiguracion } from "./configuracion";
import { nombreDispositivo, nombreZona } from "./dispositivo";

export type Dispositivo = { id: string; endpoint: string; nombre: string; desde: string };

export async function leerAjustesDeAvisos() {
  const { usuario, supabase } = await requireUser();
  const [perfil, equipos] = await Promise.all([
    supabase.from("profiles").select("reminder_time, timezone").eq("id", usuario.id).single(),
    supabase
      .from("push_subscriptions")
      .select("id, endpoint, user_agent, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const error = perfil.error ?? equipos.error;
  if (error || !perfil.data || !equipos.data) {
    // La pantalla de error de la ruta ofrece reintentar.
    throw new Error(`No se pudieron leer los avisos: ${error?.message}`);
  }

  const zona = perfil.data.timezone;
  return {
    hora: perfil.data.reminder_time.slice(0, 5),
    zona: nombreZona(zona),
    /** Hay un servicio de correo para avisar a quien no tiene un celular registrado. */
    porCorreo: Boolean(leerConfiguracion(process.env)?.smtp),
    dispositivos: equipos.data.map(
      (equipo): Dispositivo => ({
        id: equipo.id,
        endpoint: equipo.endpoint,
        nombre: nombreDispositivo(equipo.user_agent),
        desde: formatFecha(hoyEn(zona, new Date(equipo.created_at))),
      }),
    ),
  };
}

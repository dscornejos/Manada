import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Almacen } from "./envio";

/** Usa la clave secreta, que pasa por encima de los permisos: solo para el envío. */
export function crearAlmacen(url: string, claveSecreta: string): Almacen {
  const base = createClient<Database>(url, claveSecreta, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const revisar = (que: string, error: { message: string } | null) => {
    if (error) throw new Error(`${que}: ${error.message}`);
  };

  return {
    async tomar({ push, correo }) {
      const { data, error } = await base.rpc("claim_reminders", { p_push: push, p_email: correo });
      revisar("claim_reminders", error);
      return data!.map((fila) => ({
        id: fila.delivery_id,
        canal: fila.channel,
        persona: fila.user_id,
        correo: fila.email,
        zona: fila.timezone,
        mascota: fila.pet_name,
        evento: fila.care_event_id,
        titulo: fila.title,
        dia: fila.due_on,
        hora: fila.due_time,
      }));
    },

    async cerrar(id, cierre) {
      const { error } = await base.rpc("finish_reminder", {
        p_id: id,
        p_sent: cierre.enviado,
        ...(!cierre.enviado && { p_error: cierre.error, p_retry: cierre.reintentar }),
      });
      revisar("finish_reminder", error);
    },

    async dispositivos(personas) {
      const { data, error } = await base
        .from("push_subscriptions")
        .select("id, user_id, endpoint, p256dh, auth_key")
        .in("user_id", personas);
      revisar("push_subscriptions", error);
      return Map.groupBy(data!, (fila) => fila.user_id);
    },

    async quitarDispositivo(id) {
      const { error } = await base.from("push_subscriptions").delete().eq("id", id);
      revisar("push_subscriptions", error);
    },

    async marcarExito(id) {
      const { error } = await base
        .from("push_subscriptions")
        .update({ last_success_at: new Date().toISOString() })
        .eq("id", id);
      revisar("push_subscriptions", error);
    },
  };
}

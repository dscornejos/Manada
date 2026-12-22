"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { esquemaHora, esquemaSuscripcion } from "./dispositivo";

const RUTA = "/ajustes/avisos";

export type Resultado = { error?: string };

export async function registrarDispositivo(
  suscripcion: unknown,
  agente: unknown,
): Promise<Resultado> {
  const { supabase } = await requireUser();
  const datos = esquemaSuscripcion.safeParse(suscripcion);
  if (!datos.success) {
    return { error: "Este navegador no entregó datos válidos. Prueba con otro navegador." };
  }

  const { error } = await supabase.rpc("register_push_subscription", {
    p_endpoint: datos.data.endpoint,
    p_p256dh: datos.data.keys.p256dh,
    p_auth_key: datos.data.keys.auth,
    p_user_agent: typeof agente === "string" ? agente : undefined,
  });
  if (error) {
    console.error("No se pudo registrar el dispositivo:", error.code, error.message);
    return { error: "No pudimos activar los avisos. Inténtalo otra vez." };
  }

  revalidatePath(RUTA);
  return {};
}

async function borrar(columna: "id" | "endpoint", valor: string): Promise<Resultado> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq(columna, valor)
    .select("id");
  // Cero filas significa que ya no estaba: es lo que se quería.
  if (error) {
    console.error("No se pudo quitar el dispositivo:", error.code, error.message);
    return { error: "No pudimos quitar el dispositivo. Inténtalo otra vez." };
  }
  revalidatePath(RUTA);
  return {};
}

export async function quitarDispositivo(id: unknown): Promise<Resultado> {
  const valido = z.uuid().safeParse(id);
  return borrar("id", valido.success ? valido.data : "00000000-0000-0000-0000-000000000000");
}

export async function quitarDispositivoPorEndpoint(endpoint: unknown): Promise<Resultado> {
  return borrar("endpoint", typeof endpoint === "string" ? endpoint : "");
}

export type EstadoHora = { error?: string; ok?: boolean; valor?: string };

export async function guardarHora(_anterior: EstadoHora, formData: FormData): Promise<EstadoHora> {
  const { usuario, supabase } = await requireUser();
  const valor = String(formData.get("hora") ?? "");
  const hora = esquemaHora.safeParse(valor);
  if (!hora.success) return { error: hora.error.issues[0].message, valor };

  const { data, error } = await supabase
    .from("profiles")
    .update({ reminder_time: hora.data })
    .eq("id", usuario.id)
    .select("id");
  if (error || !data?.length) {
    console.error("No se pudo guardar la hora:", error?.message ?? "sin fila de perfil");
    return { error: "No pudimos guardar la hora. Inténtalo otra vez.", valor };
  }

  revalidatePath(RUTA);
  return { ok: true, valor: hora.data };
}

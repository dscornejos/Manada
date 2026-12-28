import { createClient as crearCliente } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { esRutaDeArchivo } from "@/features/miembros/roles";
import { supabaseEnv } from "@/lib/env";
import { createClient, requireUser } from "@/lib/supabase/server";
import { esCodigoDeCarne, leerCarne, type DatosCarne } from "./carne";

/** Para la familia: qué sale en el carné y, si está activo, su link. */
export async function leerCarneDeMascota(petId: string) {
  const { supabase } = await requireUser();
  const [vista, activo] = await Promise.all([
    supabase.rpc("preview_pet_card", { p_pet_id: petId }),
    supabase.from("pet_cards").select("token").eq("pet_id", petId).maybeSingle(),
  ]);
  const error = vista.error ?? activo.error;
  if (error) throw new Error(`No se pudo leer el carné: ${error.message}`);
  const carne = leerCarne(vista.data);
  if (!carne) throw new Error("No se pudo leer el carné: sin datos");
  return { carne, link: activo.data ? `${await origen()}/carne/${activo.data.token}` : null };
}

/** Para quien abre el link, sin cuenta. null si el link no sirve. Lanza si falla la consulta. */
export async function leerCarnePublico(
  codigo: string,
): Promise<{ carne: DatosCarne; fotoUrl: string | null } | null> {
  if (!esCodigoDeCarne(codigo)) return null;
  const supabase = await createClient();
  if (!supabase) throw new Error("Falta configurar Supabase");

  const { data, error } = await supabase.rpc("read_pet_card", { p_token: codigo });
  if (error) throw new Error(`No se pudo leer el carné: ${error.message}`);
  const carne = leerCarne(data);
  if (!carne) return null;
  return { carne, fotoUrl: carne.photo_path ? await firmarFoto(carne.photo_path) : null };
}

/** El sitio donde está la persona, para armar un link que se pueda enviar. */
async function origen(): Promise<string> {
  const cabeceras = await headers();
  const host = cabeceras.get("x-forwarded-host") ?? cabeceras.get("host");
  const protocolo = cabeceras.get("x-forwarded-proto")?.split(",")[0] ?? "https";
  return `${protocolo}://${host}`;
}

/**
 * Quien abre el link no tiene permiso sobre los archivos, así que firma el servidor.
 * Llámala solo con la ruta que devolvió un carné activo.
 */
async function firmarFoto(ruta: string): Promise<string | null> {
  const env = supabaseEnv();
  const clave = process.env.SUPABASE_SECRET_KEY;
  // La clave secreta pasa por encima de los permisos: solo firma rutas con la forma exacta.
  if (!env || !clave || !esRutaDeArchivo(ruta)) return null;

  const admin = crearCliente(env.url, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.storage.from("pets").createSignedUrl(ruta, 600);
  if (error) console.error("No se pudo firmar la foto del carné:", error.message);
  return data?.signedUrl ?? null;
}

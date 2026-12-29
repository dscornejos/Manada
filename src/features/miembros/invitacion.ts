import { createClient as crearCliente } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { esCodigoDeInvitacion, esRutaDeArchivo, plazoDe, type Plazo, type Rol } from "./roles";

export type VistaInvitacion =
  | { estado: "sin-configurar" }
  | { estado: "no-sirve" }
  | { estado: "vigente"; mascota: string; fotoUrl: string | null; rol: Rol; plazo: Plazo | null };

/** Lo único que ve un invitado antes de aceptar: nombre, foto, rol y fechas. Lanza si falla la consulta. */
export async function leerInvitacion(codigo: string): Promise<VistaInvitacion> {
  const supabase = await createClient();
  if (!supabase) return { estado: "sin-configurar" };
  if (!esCodigoDeInvitacion(codigo)) return { estado: "no-sirve" };

  const { data, error } = await supabase.rpc("preview_invitation", { p_token: codigo });
  if (error) throw new Error(`No se pudo leer la invitación: ${error.message}`);
  const invitacion = data[0];
  if (!invitacion) return { estado: "no-sirve" };

  return {
    estado: "vigente",
    mascota: invitacion.pet_name,
    fotoUrl: invitacion.pet_photo_path ? await firmarFoto(invitacion.pet_photo_path) : null,
    rol: invitacion.role,
    plazo: plazoDe(invitacion),
  };
}

/**
 * El invitado aún no tiene permiso sobre los archivos, así que firma el servidor.
 * Llámala solo con la ruta que devolvió una invitación vigente.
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
  if (error) console.error("No se pudo firmar la foto de la invitación:", error.message);
  return data?.signedUrl ?? null;
}

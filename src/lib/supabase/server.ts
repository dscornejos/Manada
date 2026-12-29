import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Las claves públicas que verifican la sesión cambian muy rara vez. Guardarlas diez minutos evita
 * pedirlas en cada arranque del servidor. Con una clave nueva, Supabase verifica por su cuenta.
 */
const pedir: typeof fetch = (entrada, opciones) =>
  String(entrada instanceof Request ? entrada.url : entrada).endsWith("/.well-known/jwks.json")
    ? fetch(entrada, { ...opciones, next: { revalidate: 600 } })
    : fetch(entrada, opciones);

/** Cliente para el servidor. Crea uno por petición. null sin configuración. */
export async function createClient() {
  // cookies() va primero: así ninguna página con sesión se genera en el build.
  const cookieStore = await cookies();
  const env = supabaseEnv();
  if (!env) return null;

  return createServerClient<Database>(env.url, env.publishableKey, {
    global: { fetch: pedir },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Los Server Components no pueden escribir cookies. El proxy ya
          // renueva la sesión en cada petición.
        }
      },
    },
  });
}

export type Usuario = { id: string; email: string | null };

/** La persona con sesión, con el token verificado (nunca getSession). */
export const getUser = cache(async (): Promise<Usuario | null> => {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims.sub) return null;

  return { id: data.claims.sub, email: data.claims.email ?? null };
});

/**
 * La barrera de acceso. Llámala en cada página y server action privada:
 * el proxy solo redirige, no protege.
 */
export async function requireUser() {
  const usuario = await getUser();
  if (!usuario) redirect("/entrar");
  const supabase = (await createClient())!;
  return { usuario, supabase };
}

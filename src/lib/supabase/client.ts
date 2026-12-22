import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

/** Cliente para el navegador. null si el servicio no está configurado. */
export function createClient() {
  const env = supabaseEnv();
  return env ? createBrowserClient<Database>(env.url, env.publishableKey) : null;
}

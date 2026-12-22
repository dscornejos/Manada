import { z } from "zod";

const esquemaSupabase = z.object({
  url: z.url({ protocol: /^https?$/ }),
  publishableKey: z.string().min(1),
});

export type SupabaseEnv = z.infer<typeof esquemaSupabase>;

export function leerSupabaseEnv(valores: {
  url: string | undefined;
  publishableKey: string | undefined;
}): SupabaseEnv | null {
  const resultado = esquemaSupabase.safeParse(valores);
  return resultado.success ? resultado.data : null;
}

/** null cuando falta o está mal la configuración: la app debe seguir abriendo. */
export function supabaseEnv(): SupabaseEnv | null {
  // Se leen con el nombre completo para que Next los incruste en el navegador.
  return leerSupabaseEnv({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

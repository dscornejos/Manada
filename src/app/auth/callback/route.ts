import type { NextRequest } from "next/server";
import { faltaNombre, leerPerfil } from "@/features/miembros/perfil";
import { conNext, rutaSegura } from "@/lib/rutas";
import { createClient } from "@/lib/supabase/server";

// Location relativo: así no depende del nombre de host detrás de un proxy.
function ir(ruta: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: ruta, "Cache-Control": "private, no-store" },
  });
}

/**
 * Último paso de todo ingreso. Google llega con `code`; el ingreso por correo
 * ya trae la sesión en las cookies.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = rutaSegura(params.get("next"));
  const error = (motivo: string) =>
    ir(`/entrar?error=${motivo}&next=${encodeURIComponent(next)}`);

  const supabase = await createClient();
  if (!supabase) return error("config");
  if (params.has("error")) return error("google");

  const code = params.get("code");
  if (code) {
    const resultado = await supabase.auth.exchangeCodeForSession(code);
    if (resultado.error) return error("google");
  }

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) return error("sesion");

  const perfil = await leerPerfil(data.claims.sub);
  return ir(faltaNombre(perfil) ? conNext("/bienvenida", next) : next);
}

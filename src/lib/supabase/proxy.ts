import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/env";
import type { Database } from "./database.types";

const RUTAS_PRIVADAS = [
  "/hoy",
  "/calendario",
  "/cuidados",
  "/mascotas",
  "/sintomas",
  "/gastos",
  "/ajustes",
  "/bienvenida",
];

export function esRutaPrivada(pathname: string): boolean {
  return RUTAS_PRIVADAS.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));
}

/** Renueva la sesión y manda a /entrar a quien no la tiene. */
export async function updateSession(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  let cabecerasDeCache: Record<string, string> = {};
  let conSesion = false;

  const env = supabaseEnv();
  if (env) {
    const supabase = createServerClient<Database>(env.url, env.publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          respuesta = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            respuesta.cookies.set(name, value, options),
          );
          cabecerasDeCache = headers ?? {};
          Object.entries(cabecerasDeCache).forEach(([nombre, valor]) =>
            respuesta.headers.set(nombre, valor),
          );
        },
      },
    });

    // No pongas código entre createServerClient y getClaims.
    const { data } = await supabase.auth.getClaims();
    conSesion = Boolean(data?.claims);
  }

  const { pathname, search } = request.nextUrl;
  if (conSesion || !esRutaPrivada(pathname)) return respuesta;

  const destino = request.nextUrl.clone();
  const entrar = new URL(`/entrar?next=${encodeURIComponent(pathname + search)}`, request.url);
  destino.pathname = entrar.pathname;
  destino.search = entrar.search;

  const redireccion = NextResponse.redirect(destino);
  respuesta.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
  Object.entries(cabecerasDeCache).forEach(([nombre, valor]) =>
    redireccion.headers.set(nombre, valor),
  );
  return redireccion;
}

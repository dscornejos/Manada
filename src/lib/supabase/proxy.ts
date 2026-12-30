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

/** A dónde va quien pide una ruta que no le toca, o null si puede seguir. */
export function desvio(pathname: string, search: string, conSesion: boolean): string | null {
  // La portada presenta la app: quien ya entró va directo a lo suyo.
  if (conSesion) return pathname === "/" ? "/hoy" : null;
  return esRutaPrivada(pathname) ? `/entrar?next=${encodeURIComponent(pathname + search)}` : null;
}

/** Renueva la sesión, manda a /entrar a quien no la tiene y a Hoy a quien vuelve a la portada. */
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
  const ruta = desvio(pathname, search, conSesion);
  if (!ruta) return respuesta;

  const destino = request.nextUrl.clone();
  const nueva = new URL(ruta, request.url);
  destino.pathname = nueva.pathname;
  destino.search = nueva.search;

  const redireccion = NextResponse.redirect(destino);
  respuesta.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
  Object.entries(cabecerasDeCache).forEach(([nombre, valor]) =>
    redireccion.headers.set(nombre, valor),
  );
  return redireccion;
}

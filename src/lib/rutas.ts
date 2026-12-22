export const RUTA_INICIAL = "/hoy";

const BASE = "https://manada.invalid";

/**
 * Devuelve `next` solo si es una ruta relativa de este mismo sitio.
 * Cualquier otra cosa (URL absoluta, "//", barras invertidas, caracteres
 * escondidos o codificados) cae en `porDefecto`.
 */
export function rutaSegura(next: unknown, porDefecto: string = RUTA_INICIAL): string {
  if (typeof next !== "string" || next.length > 512) return porDefecto;

  const corte = next.search(/[?#]/);
  let ruta = corte === -1 ? next : next.slice(0, corte);

  // Revisa la ruta tal cual y también después de decodificarla.
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    if (!ruta.startsWith("/") || ruta.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(ruta)) {
      return porDefecto;
    }
    let decodificada: string;
    try {
      decodificada = decodeURIComponent(ruta);
    } catch {
      return porDefecto;
    }
    if (decodificada === ruta) break;
    if (vuelta === 3) return porDefecto;
    ruta = decodificada;
  }

  if (/[\\\u0000-\u001f\u007f]/.test(next)) return porDefecto;

  const url = new URL(next, BASE);
  // "/..//otro.com" se normaliza a "//otro.com".
  if (url.origin !== BASE || url.pathname.startsWith("//")) return porDefecto;
  // Volver a las pantallas de acceso solo daría vueltas.
  if (/^\/(entrar|auth)(\/|$)/.test(url.pathname)) return porDefecto;

  return url.pathname + url.search + url.hash;
}

/** Añade `?next=` a una ruta, salvo que sea el destino de siempre. */
export function conNext(ruta: string, next: string): string {
  return next === RUTA_INICIAL ? ruta : `${ruta}?next=${encodeURIComponent(next)}`;
}

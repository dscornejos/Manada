import type { requireUser } from "./server";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

const VIGENCIA = 60 * 60;
/** Al reusarla, a la URL le queda al menos media hora. */
const REUSO_MS = 30 * 60 * 1000;
const MAXIMO = 2000;

const firmadas = new Map<string, { url: string; hasta: number }>();

/**
 * URL firmadas del bucket privado, por ruta. Repite la misma URL un rato: si cambiara en cada
 * visita, el celular volvería a descargar todas las fotos. Se guarda por persona, así nadie
 * recibe una que firmó otra.
 */
export async function firmarArchivos(
  supabase: Supabase,
  persona: string,
  rutas: (string | null)[],
  ahora = Date.now(),
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  const faltan = new Set<string>();
  for (const ruta of rutas) {
    if (ruta === null) continue;
    const guardada = firmadas.get(`${persona} ${ruta}`);
    if (guardada && guardada.hasta > ahora) urls.set(ruta, guardada.url);
    else faltan.add(ruta);
  }
  if (faltan.size === 0) return urls;

  // Sin foto se ve la inicial, así que un error aquí no detiene la pantalla.
  const { data, error } = await supabase.storage
    .from("pets")
    .createSignedUrls([...faltan], VIGENCIA);
  if (error) console.error("No se pudieron firmar los archivos:", error.message);
  if (firmadas.size > MAXIMO) firmadas.clear();
  for (const { path, signedUrl } of data ?? []) {
    if (!path || !signedUrl) continue;
    urls.set(path, signedUrl);
    firmadas.set(`${persona} ${path}`, { url: signedUrl, hasta: ahora + REUSO_MS });
  }
  return urls;
}

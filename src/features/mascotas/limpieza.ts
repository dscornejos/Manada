import type { requireUser } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

/**
 * Borrar un archivo que sobra no debe frenar a la persona; queda registrado.
 * No toca uno que otra fila de la mascota todavía usa.
 */
export async function quitarArchivos(
  supabase: Supabase,
  petId: string,
  rutas: (string | null | undefined)[],
) {
  const candidatas = rutas.filter((r): r is string => Boolean(r));
  if (candidatas.length === 0) return;
  const [fotos, adjuntos, sintomas] = await Promise.all([
    supabase.from("pets").select("photo_path").eq("id", petId),
    supabase.from("health_records").select("attachment_path").eq("pet_id", petId),
    supabase.from("symptoms").select("photo_path").eq("pet_id", petId),
  ]);
  if (fotos.error || adjuntos.error || sintomas.error) {
    console.error("No se revisó el uso de los archivos; se conservan.");
    return;
  }
  const enUso = new Set([
    ...fotos.data.map((f) => f.photo_path),
    ...adjuntos.data.map((a) => a.attachment_path),
    ...sintomas.data.map((s) => s.photo_path),
  ]);
  const sobran = candidatas.filter((r) => !enUso.has(r));
  if (sobran.length === 0) return;
  // Sin permiso sobre un archivo no hay error: solo no aparece en lo borrado.
  const { data, error } = await supabase.storage.from("pets").remove(sobran);
  if (error || data.length < sobran.length) {
    console.error("Quedaron archivos sin borrar:", error?.message ?? sobran.join(", "));
  }
}

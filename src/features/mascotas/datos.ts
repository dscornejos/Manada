import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { hoyEn } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";
import type { Mascota, Rol } from "./modelo";

const UNA_HORA = 60 * 60;

/** Un error de lectura llega a error.tsx; nunca se muestra como lista vacía. */
function exigir<T>(resultado: { data: T | null; error: { message: string } | null }): T {
  if (resultado.error || resultado.data === null) {
    throw new Error(`No se pudo leer: ${resultado.error?.message ?? "sin datos"}`);
  }
  return resultado.data;
}

export const hoyDeLaPersona = cache(async () => {
  const { usuario, supabase } = await requireUser();
  const { data } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", usuario.id)
    .maybeSingle();
  return hoyEn(data?.timezone ?? "America/Lima");
});

/** URL firmadas del bucket privado, por ruta. */
export async function firmar(rutas: (string | null)[]): Promise<Map<string, string>> {
  const { supabase } = await requireUser();
  const validas = rutas.filter((r): r is string => r !== null);
  const urls = new Map<string, string>();
  if (validas.length === 0) return urls;

  const { data, error } = await supabase.storage.from("pets").createSignedUrls(validas, UNA_HORA);
  if (error) console.error("No se pudieron firmar los archivos:", error.message);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

export async function leerMascotas() {
  const { supabase } = await requireUser();
  const mascotas = exigir(await supabase.from("pets").select("*").order("name"));
  const fotos = await firmar(mascotas.map((m) => m.photo_path));
  return mascotas.map((m) => ({ ...m, fotoUrl: fotos.get(m.photo_path ?? "") }));
}

/** La mascota y el rol de quien mira. Si no es miembro, 404. */
export const leerMascota = cache(async (id: string) => {
  const { usuario, supabase } = await requireUser();
  if (!z.guid().safeParse(id).success) notFound();

  const [mascota, miembro] = await Promise.all([
    supabase.from("pets").select("*").eq("id", id).maybeSingle(),
    supabase.from("pet_members").select("role").eq("pet_id", id).eq("user_id", usuario.id).maybeSingle(),
  ]);
  const error = mascota.error ?? miembro.error;
  if (error) throw new Error(`No se pudo leer: ${error.message}`);
  if (!mascota.data || !miembro.data) notFound();

  const fotos = await firmar([mascota.data.photo_path]);
  return {
    mascota: mascota.data,
    fotoUrl: fotos.get(mascota.data.photo_path ?? ""),
    rol: miembro.data.role as Rol,
    yo: usuario.id,
  };
});

export async function leerRegistros(petId: string) {
  const { supabase } = await requireUser();
  return exigir(
    await supabase
      .from("health_records")
      .select("*")
      .eq("pet_id", petId)
      .order("occurred_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
  );
}

export async function leerPesos(petId: string) {
  const { supabase } = await requireUser();
  return exigir(
    await supabase
      .from("weights")
      .select("*")
      .eq("pet_id", petId)
      .order("weighed_on", { ascending: false })
      .order("created_at", { ascending: false }),
  );
}

export async function leerRegistro(petId: string, id: string) {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(id).success) notFound();
  const { data, error } = await supabase
    .from("health_records")
    .select("*")
    .eq("pet_id", petId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer: ${error.message}`);
  if (!data) notFound();
  return data;
}

export async function leerPeso(petId: string, id: string) {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(id).success) notFound();
  const { data, error } = await supabase
    .from("weights")
    .select("*")
    .eq("pet_id", petId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer: ${error.message}`);
  if (!data) notFound();
  return data;
}

/** Nombre de quien anotó algo. Quien ya no comparte mascota es "Exmiembro". */
export async function leerAutores(ids: (string | null)[]) {
  const { supabase } = await requireUser();
  const unicos = [...new Set(ids.filter((id): id is string => id !== null))];
  const nombres = new Map<string, string>();
  if (unicos.length > 0) {
    const perfiles = exigir(
      await supabase.from("profiles").select("id, display_name").in("id", unicos),
    );
    for (const p of perfiles) nombres.set(p.id, p.display_name || "Sin nombre");
  }
  return (id: string | null) => (id && nombres.get(id)) || "Exmiembro";
}

/** Plantillas de la especie y los títulos que la mascota ya tiene activos. */
export async function leerPlantillas(petId: string, especie: Mascota["species"]) {
  const { supabase } = await requireUser();
  const [plantillas, planes] = await Promise.all([
    supabase.from("care_templates").select("*").eq("species", especie).order("sort_order"),
    supabase.from("care_plans").select("title").eq("pet_id", petId).eq("active", true),
  ]);
  const puestos = new Set(exigir(planes).map((p) => p.title));
  return exigir(plantillas).map((p) => ({ ...p, puesta: puestos.has(p.title) }));
}

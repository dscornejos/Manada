import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { diaYHora } from "@/features/cuidados/textos";
import { sumarDias } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";
import { DIAS_RESUMEN, type Sintoma } from "./modelo";

function exigir<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error || data === null) {
    throw new Error(`No se pudieron leer los síntomas: ${error?.message ?? "sin datos"}`);
  }
  return data;
}

/** Día y hora de este momento para quien mira. */
export const ahoraDeLaPersona = cache(async () => {
  const { usuario, supabase } = await requireUser();
  const { data } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", usuario.id)
    .maybeSingle();
  return diaYHora(new Date().toISOString(), data?.timezone ?? "America/Lima");
});

export const LIMITE_SINTOMAS = 200;

/** Lo más reciente primero. */
export async function leerSintomas(petId: string): Promise<Sintoma[]> {
  const { supabase } = await requireUser();
  return exigir(
    await supabase
      .from("symptoms")
      .select("*")
      .eq("pet_id", petId)
      .order("occurred_on", { ascending: false })
      .order("occurred_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(LIMITE_SINTOMAS),
  );
}

/** Los últimos 30 días de varias mascotas: Hoy muestra lo nuevo y cuántas veces pasó. */
export async function leerSintomasRecientes(mascotas: string[], hoy: string): Promise<Sintoma[]> {
  if (mascotas.length === 0) return [];
  const { supabase } = await requireUser();
  return exigir(
    await supabase
      .from("symptoms")
      .select("*")
      .in("pet_id", mascotas)
      .gte("occurred_on", sumarDias(hoy, 1 - DIAS_RESUMEN))
      .order("occurred_on", { ascending: false })
      .order("occurred_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
  );
}

export async function leerSintoma(petId: string, id: string): Promise<Sintoma> {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(id).success) notFound();
  const { data, error } = await supabase
    .from("symptoms")
    .select("*")
    .eq("pet_id", petId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el síntoma: ${error.message}`);
  if (!data) notFound();
  return data;
}

import { leerSintomas } from "@/features/sintomas/datos";
import { requireUser } from "@/lib/supabase/server";
import { leerCarne } from "./carne";
import { leerMascota, leerPesos, leerRegistros } from "./datos";
import { hoyDeLosCuidados } from "./modelo";
import { armarResumen } from "./resumen";

/** Solo para la familia: lee con la sesión de quien mira. Si no es miembro, 404. */
export async function leerResumen(petId: string) {
  const { mascota, rol } = await leerMascota(petId);
  const { supabase } = await requireUser();
  const [registros, pesos, sintomas, planes, vista] = await Promise.all([
    leerRegistros(petId),
    leerPesos(petId),
    leerSintomas(petId),
    supabase
      .from("care_plans")
      .select(
        "title, note, starts_on, ends_on, active, times, repeat_every, repeat_unit, repeat_from, care_events(done_at)",
      )
      .eq("pet_id", petId)
      .eq("kind", "medication")
      .eq("care_events.status", "done")
      .order("title")
      // La última dosis de cada plan.
      .order("done_at", { referencedTable: "care_events", ascending: false })
      .limit(1, { referencedTable: "care_events" }),
    supabase.rpc("preview_pet_card", { p_pet_id: petId }),
  ]);
  const error = planes.error ?? vista.error;
  if (error) throw new Error(`No se pudo leer el resumen: ${error.message}`);

  const resumen = armarResumen({
    mascota,
    registros,
    pesos,
    sintomas,
    medicinas: planes.data!.map(({ care_events, ...plan }) => ({
      ...plan,
      ultimaDosis: care_events[0]?.done_at ?? null,
    })),
    desparasitaciones: leerCarne(vista.data)?.dewormings ?? [],
    hoy: hoyDeLosCuidados(),
  });
  return { resumen, rol };
}

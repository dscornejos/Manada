import { requireUser } from "@/lib/supabase/server";
import { puedeEditar, type Contexto, type Evento } from "./datos";
import { diaYHora } from "./textos";

/** Lo que necesita la hoja para guardar en Salud una vacuna ya puesta. */
export type VacunaPorGuardar = {
  eventoId: string;
  titulo: string;
  mascota: string;
  /** El día en que se marcó. */
  fecha: string;
  hoy: string;
  yo: string;
  pagadores: { id: string; nombre: string }[];
  /** El costo de esta vez ya está en Gastos. */
  costoAnotado: boolean;
};

/** null si no es una vacuna hecha, si ya se guardó o si la persona solo mira. */
export async function vacunaPorGuardar(
  evento: Pick<Evento, "id" | "pet_id" | "status" | "done_at"> & {
    plan: Pick<Evento["plan"], "title" | "kind">;
  },
  ctx: Contexto,
): Promise<VacunaPorGuardar | null> {
  const mascota = ctx.mascotas.find((m) => m.id === evento.pet_id);
  if (!mascota || !puedeEditar(mascota)) return null;
  if (evento.plan.kind !== "vaccine" || evento.status !== "done" || !evento.done_at) return null;

  const { supabase } = await requireUser();
  const [registros, gastos] = await Promise.all([
    supabase
      .from("health_records")
      .select("id")
      .eq("pet_id", evento.pet_id)
      .eq("kind", "vaccine")
      .eq("title", evento.plan.title)
      .gte("created_at", evento.done_at)
      .limit(1),
    supabase.from("expenses").select("id").eq("care_event_id", evento.id).limit(1),
  ]);
  const error = registros.error ?? gastos.error;
  if (error) throw new Error(`No se pudo leer la vacuna: ${error.message}`);
  if (registros.data!.length) return null;

  return {
    eventoId: evento.id,
    titulo: evento.plan.title,
    mascota: mascota.nombre,
    fecha: diaYHora(evento.done_at, ctx.timezone).dia,
    hoy: ctx.hoy,
    yo: ctx.yo,
    pagadores: mascota.cuidadores,
    costoAnotado: gastos.data!.length > 0,
  };
}

import { sumarPeriodo } from "@/lib/fechas";
import type { UnidadRepeticion } from "./plantillas";

type Repeticion = { repeat_every: number | null; repeat_unit: UnidadRepeticion | null };

/** Lo que se hace a diario empieza hoy: no hace falta preguntar por la última vez. */
export function preguntaUltimaVez({ repeat_every, repeat_unit }: Repeticion) {
  return repeat_every !== null && repeat_unit !== null && repeat_unit !== "day";
}

/**
 * Cuándo toca según la última vez que se hizo. Si ya debía haberse hecho, toca
 * hoy y `tocaba` dice qué día era. null si la fecha no sirve para calcular.
 */
export function proximaVez(
  ultima: string,
  { repeat_every, repeat_unit }: Repeticion,
  hoy: string,
): { fecha: string; tocaba: string | null } | null {
  if (repeat_every === null || repeat_unit === null) return null;
  // Al escribir el año a mano, el campo pasa por años como 0002.
  if (ultima < "2000-01-01" || ultima > hoy) return null;
  const fecha = sumarPeriodo(ultima, repeat_every, repeat_unit);
  return fecha < hoy ? { fecha: hoy, tocaba: fecha } : { fecha, tocaba: null };
}

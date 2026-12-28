/** `mes` null: se ve la semana. */
export type FiltrosCalendario = { mes: string | null; dia: string | null; persona: string };

/** La misma pantalla con otros filtros. */
export function enlaceHoy(filtros: FiltrosCalendario, cambios: Partial<FiltrosCalendario> = {}) {
  const { mes, dia, persona } = { ...filtros, ...cambios };
  const query = new URLSearchParams();
  if (mes) query.set("mes", mes);
  if (dia) query.set("dia", dia);
  if (persona !== "todas") query.set("persona", persona);
  return query.size ? `/hoy?${query}` : "/hoy";
}

/** Lo que falta hoy, en una frase. null si hoy no toca nada ni hay atrasos. */
export function resumenDeHoy(faltan: number, atrasados: number, total: number) {
  const hoy = faltan === 1 ? "Falta 1 cuidado de hoy" : `Faltan ${faltan} cuidados de hoy`;
  const antes = atrasados === 1 ? "hay 1 atrasado" : `hay ${atrasados} atrasados`;
  if (faltan && atrasados) return `${hoy} y ${antes}.`;
  if (faltan) return `${hoy}.`;
  if (atrasados) return `${antes[0].toUpperCase()}${antes.slice(1)}.`;
  return total ? "Todo lo de hoy está hecho." : null;
}

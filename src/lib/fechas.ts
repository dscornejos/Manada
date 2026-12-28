/**
 * Las fechas son días del calendario local en formato "YYYY-MM-DD".
 * Las cuentas se hacen siempre en UTC para que la zona horaria del equipo
 * nunca mueva el día.
 */
const PATRON = /^(\d{4})-(\d{2})-(\d{2})$/;

function aUtc(fecha: string): Date {
  const partes = PATRON.exec(fecha);
  if (partes) {
    const [, anio, mes, dia] = partes.map(Number);
    const resultado = new Date(Date.UTC(2000, 0, 1));
    resultado.setUTCFullYear(anio, mes - 1, dia);
    // Rechaza días que no existen, como el 30 de febrero.
    if (resultado.toISOString().slice(0, 10) === fecha) return resultado;
  }
  throw new RangeError(`Fecha no válida: ${fecha}`);
}

export function formatFecha(
  fecha: string,
  opciones: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  return new Intl.DateTimeFormat("es-PE", { ...opciones, timeZone: "UTC" }).format(aUtc(fecha));
}

/** El día de hoy para alguien que está en la zona horaria indicada. */
export function hoyEn(timezone: string, ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(ahora);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((parte) => parte.type === tipo)!.value;
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}

export function sumarDias(fecha: string, dias: number): string {
  if (!Number.isInteger(dias)) throw new RangeError(`Cantidad de días no válida: ${dias}`);
  const resultado = aUtc(fecha);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado.toISOString().slice(0, 10);
}

/**
 * Suma días, semanas, meses o años igual que la base: si el día no existe en
 * el mes que toca, usa el último (31 de enero más un mes es 28 de febrero).
 */
export function sumarPeriodo(
  fecha: string,
  cantidad: number,
  unidad: "day" | "week" | "month" | "year",
): string {
  if (unidad === "day") return sumarDias(fecha, cantidad);
  if (unidad === "week") return sumarDias(fecha, cantidad * 7);
  if (!Number.isInteger(cantidad)) throw new RangeError(`Cantidad no válida: ${cantidad}`);
  const resultado = aUtc(fecha);
  const dia = resultado.getUTCDate();
  resultado.setUTCDate(1);
  resultado.setUTCMonth(resultado.getUTCMonth() + cantidad * (unidad === "year" ? 12 : 1));
  const ultimo = new Date(resultado);
  ultimo.setUTCMonth(ultimo.getUTCMonth() + 1, 0);
  resultado.setUTCDate(Math.min(dia, ultimo.getUTCDate()));
  return resultado.toISOString().slice(0, 10);
}

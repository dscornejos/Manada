const kilos = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });

export const formatKg = (kg: number) => `${kilos.format(kg)} kg`;

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Edad en palabras a partir de dos fechas "YYYY-MM-DD". */
export function edad(nacimiento: string, hoy: string): string {
  const [a1, m1, d1] = nacimiento.split("-").map(Number);
  const [a2, m2, d2] = hoy.split("-").map(Number);
  const meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (meses < 1) return "Menos de 1 mes";
  if (meses < 12) return plural(meses, "mes", "meses");
  return plural(Math.floor(meses / 12), "año", "años");
}

/** Cuánto subió o bajó respecto de la medición anterior. */
export function cambio(actual: number, anterior: number): string {
  // En gramos para que 4.3 - 4.1 no dé 0.1999…
  const gramos = Math.round(actual * 100) - Math.round(anterior * 100);
  if (gramos === 0) return "Sin cambios";
  return `${gramos > 0 ? "Subió" : "Bajó"} ${formatKg(Math.abs(gramos) / 100)}`;
}

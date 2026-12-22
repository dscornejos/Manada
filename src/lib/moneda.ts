const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });

/** "S/ 1,234.50" (el espacio es de no separación). */
export function formatSoles(monto: number): string {
  return soles.format(monto);
}

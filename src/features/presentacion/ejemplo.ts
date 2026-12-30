import { aLas } from "@/features/cuidados/textos";

/** "HH:mm" en el reloj de quien mira. */
export function horaDe(fecha: Date) {
  return [fecha.getHours(), fecha.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Lo que dice la fila del paseo, con las mismas frases que Hoy. */
export function paseo(hora: string | null) {
  return hora ? `Lo hiciste tú ${aLas(hora)}` : "Todavía nadie";
}

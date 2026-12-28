import { sumarDias } from "@/lib/fechas";

const MES = /^(20\d{2})-(0[1-9]|1[0-2])$/;

/** El mes pedido en la URL, o el de `hoy` si no es válido. */
export function mesValido(mes: unknown, hoy: string) {
  return typeof mes === "string" && MES.test(mes) ? mes : hoy.slice(0, 7);
}

/** Un día que existe, entre los años que acepta la base. Si no, null. */
export function diaValido(dia: unknown) {
  if (typeof dia !== "string" || dia < "2000-01-01" || dia > "2100-12-31") return null;
  try {
    return sumarDias(dia, 0);
  } catch {
    return null;
  }
}

export function sumarMeses(mes: string, meses: number) {
  const [anio, numero] = mes.split("-").map(Number);
  const total = anio * 12 + numero - 1 + meses;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Los siete días, de lunes a domingo, de la semana de `dia`. */
export function semanaDe(dia: string): string[] {
  // 0 es lunes.
  const diaDeSemana = (new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7;
  const lunes = sumarDias(dia, -diaDeSemana);
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}

/** Semanas completas, de lunes a domingo, que cubren el mes. */
export function semanasDelMes(mes: string): string[][] {
  const primero = `${mes}-01`;
  const siguiente = `${sumarMeses(mes, 1)}-01`;
  const semanas: string[][] = [];
  for (let semana = semanaDe(primero); semana[0] < siguiente; semana = semanaDe(sumarDias(semana[0], 7))) {
    semanas.push(semana);
  }
  return semanas;
}

type ConFecha = { due_on: string; due_time: string | null };

/** Por día y hora; lo que no tiene hora va al final del día. */
export function porFechaYHora(a: ConFecha, b: ConFecha) {
  const clave = (e: ConFecha) => `${e.due_on} ${e.due_time ?? "99"}`;
  return clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0;
}

/** Hasta esta hora, la dosis de anoche que sigue pendiente va antes que la de hoy. */
const FIN_DE_LA_MADRUGADA = "06:00";

/**
 * La vez que toca ahora, entre las de un plan: la última que ya llegó o que ya se marcó. Si fue otro
 * día y hoy hay una, la primera de hoy. Si aún no llega ninguna, la próxima. Una vez hecha también
 * cuenta: quien abre el enlace ve quién la hizo, en vez de marcar la siguiente por error.
 */
export function laQueToca<T extends ConFecha & { status: string }>(eventos: T[], hoy: string, hora: string) {
  const enOrden = [...eventos].sort(porFechaYHora);
  // Una hora antes ya cuenta: la pastilla de las 8 se puede dar a las 7:15.
  const limite = `${String(Number(hora.slice(0, 2)) + 1).padStart(2, "0")}${hora.slice(2)}`;
  const llego = (e: T) =>
    e.status !== "pending" ||
    e.due_on < hoy ||
    (e.due_on === hoy && (!e.due_time || e.due_time.slice(0, 5) <= limite));
  const ultima = enOrden.findLast(llego);
  if (!ultima) return enOrden[0];
  const deAnoche = ultima.status === "pending" && hora < FIN_DE_LA_MADRUGADA;
  if (ultima.due_on >= hoy || deAnoche) return ultima;
  return enOrden.find((e) => e.due_on === hoy) ?? ultima;
}

export function agrupar<T>(filas: T[], clave: (fila: T) => string) {
  const grupos = new Map<string, T[]>();
  for (const fila of filas) {
    const grupo = grupos.get(clave(fila));
    if (grupo) grupo.push(fila);
    else grupos.set(clave(fila), [fila]);
  }
  return grupos;
}

export type FiltroPersona = "todas" | "nadie" | (string & {});

/** Una persona ve lo que le toca y lo que hizo. "nadie": pendiente y sin responsable. */
export function tocaA(
  evento: { assigned_to: string | null; done_by: string | null; status: string },
  persona: FiltroPersona,
) {
  if (persona === "todas") return true;
  if (persona === "nadie") return evento.status === "pending" && !evento.assigned_to;
  return evento.status === "pending" ? evento.assigned_to === persona : evento.done_by === persona;
}

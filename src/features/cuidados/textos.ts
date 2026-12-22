import { formatFecha, hoyEn, sumarDias } from "@/lib/fechas";
import type { Enums } from "@/lib/supabase/database.types";

export type Tipo = Enums<"care_kind">;
export type Unidad = Enums<"repeat_unit">;
export type Estado = Enums<"care_status">;

export const TIPOS: Record<Tipo, string> = {
  vaccine: "Vacuna",
  deworming: "Desparasitación",
  antiparasitic: "Antipulgas y garrapatas",
  medication: "Medicina",
  vet_visit: "Visita al veterinario",
  bath: "Baño",
  grooming: "Peluquería",
  other: "Otro",
};

export const UNIDADES: Record<Unidad, { uno: string; varios: string; todos: string }> = {
  day: { uno: "día", varios: "días", todos: "Todos los días" },
  week: { uno: "semana", varios: "semanas", todos: "Cada semana" },
  month: { uno: "mes", varios: "meses", todos: "Cada mes" },
  year: { uno: "año", varios: "años", todos: "Cada año" },
};

export const EXMIEMBRO = "Exmiembro";

const DIA_Y_MES = { day: "numeric", month: "long" } as const;

export function mayuscula(texto: string) {
  return texto.charAt(0).toLocaleUpperCase("es-PE") + texto.slice(1);
}

/** Une con comas y una "y" al final: "a, b y c". */
export function enLista(partes: string[]) {
  if (partes.length < 2) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}

/** "20:00" o "20:00:00" como "8:00 p. m.", con espacios que no se cortan. */
export function formatHora(hora: string) {
  const [h, m] = hora.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}\u00a0${h < 12 ? "a.\u00a0m." : "p.\u00a0m."}`;
}

/** "a las 8:00 p. m." o "a la 1:00 p. m.". */
export function aLas(hora: string) {
  return `${Number(hora.split(":")[0]) % 12 === 1 ? "a la" : "a las"} ${formatHora(hora)}`;
}

/** Día y hora de un instante para alguien en esa zona horaria. */
export function diaYHora(instante: string, timezone: string) {
  const fecha = new Date(instante);
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)!.value;
  return { dia: hoyEn(timezone, fecha), hora: `${valor("hour")}:${valor("minute")}` };
}

/** "hoy", "mañana", "ayer" o "el jueves 24 de diciembre". */
export function cuando(fecha: string, hoy: string) {
  if (fecha === hoy) return "hoy";
  if (fecha === sumarDias(hoy, 1)) return "mañana";
  if (fecha === sumarDias(hoy, -1)) return "ayer";
  const conAnio = fecha.slice(0, 4) !== hoy.slice(0, 4);
  return `el ${formatFecha(fecha, {
    weekday: "long",
    ...DIA_Y_MES,
    ...(conAnio && { year: "numeric" }),
  }).replace(",", "")}`;
}

export type Regla = {
  repeat_every: number | null;
  repeat_unit: Unidad | null;
  repeat_from: Enums<"repeat_from">;
  times: string[];
};

/** "Cada 3 meses, contando desde que se hace", "Todos los días a las 8:00 a. m.". */
export function describirRegla({ repeat_every, repeat_unit, repeat_from, times }: Regla) {
  const horas = times.length ? ` ${enLista(times.map(aLas))}` : "";
  if (!repeat_every || !repeat_unit) return `Una sola vez${horas}`;
  const unidad = UNIDADES[repeat_unit];
  const cada = repeat_every === 1 ? unidad.todos : `Cada ${repeat_every} ${unidad.varios}`;
  return `${cada}${horas}${repeat_from === "completed" ? ", contando desde que se hace" : ""}`;
}

export function describirAvisos(dias: number[]) {
  if (!dias.length) return "Sin avisos";
  const partes = [...dias]
    .sort((a, b) => a - b)
    .map((n) => (n === 0 ? "el mismo día" : n === 1 ? "1 día antes" : `${n} días antes`));
  return mayuscula(enLista(partes));
}

/** Quién es alguien, visto por la persona `yo`. */
export function nombrar(id: string | null, yo: string, nombres: ReadonlyMap<string, string>) {
  if (id === yo) return "tú";
  return (id && nombres.get(id)) || EXMIEMBRO;
}

type EventoParaTexto = {
  due_on: string;
  due_time: string | null;
  assigned_to: string | null;
  status: Estado;
  done_by: string | null;
  done_at: string | null;
};

type Contexto = {
  yo: string;
  nombres: ReadonlyMap<string, string>;
  hoy: string;
  timezone: string;
};

/** Una frase que responde quién lo hizo o a quién le toca. */
export function detalleEvento(evento: EventoParaTexto, ctx: Contexto) {
  if (evento.status !== "pending" && evento.done_at) {
    const { dia, hora } = diaYHora(evento.done_at, ctx.timezone);
    const verbo =
      evento.done_by === ctx.yo
        ? evento.status === "done"
          ? "Lo hiciste tú"
          : "Lo omitiste tú"
        : `${evento.status === "done" ? "Lo hizo" : "Lo omitió"} ${nombrar(evento.done_by, ctx.yo, ctx.nombres)}`;
    return `${verbo} ${dia === ctx.hoy ? "" : `${cuando(dia, ctx.hoy)} `}${aLas(hora)}`;
  }
  const hora = evento.due_time ? ` ${aLas(evento.due_time)}` : "";
  if (!evento.assigned_to) return `Todavía nadie${hora && `. Toca${hora}`}`;
  return evento.assigned_to === ctx.yo
    ? `Te toca a ti${hora}`
    : `Le toca a ${nombrar(evento.assigned_to, ctx.yo, ctx.nombres)}${hora}`;
}

/** Igual que `detalleEvento`, pero dice también el día. Para listas de varios días. */
export function detalleConFecha(evento: EventoParaTexto, ctx: Contexto) {
  if (evento.status !== "pending") return detalleEvento(evento, ctx);
  const dia = cuando(evento.due_on, ctx.hoy);
  const hora = evento.due_time ? ` ${aLas(evento.due_time)}` : "";
  const quien = evento.assigned_to
    ? detalleEvento({ ...evento, due_time: null }, ctx)
    : "Sin responsable";
  // "8:00 a. m." ya termina en punto.
  return `${evento.due_on < ctx.hoy ? `Tocaba ${dia}` : mayuscula(dia)}${hora || "."} ${quien}`;
}

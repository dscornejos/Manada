// El archivo de calendario (.ics, RFC 5545) con los cuidados elegidos. Sin red ni base de datos:
// lo arma el servidor al descargarlo y el navegador al compartirlo desde la app en iPhone.
import { hoyEn, sumarDias, sumarPeriodo } from "@/lib/fechas";
import type { UnidadRepeticion } from "./plantillas";
import { diaYHora } from "./textos";

/** Una hora de un cuidado: en el calendario es un evento, que se repite o no. */
export type Vez = {
  /** Fijo por cuidado y hora: al agregarlo otra vez, el calendario puede reconocerlo. */
  uid: string;
  titulo: string;
  /** Lleva a la vez que toca, para marcarla en Manada. */
  ruta: string;
  dia: string;
  hora: string;
  regla: string | null;
  /** Último día en que se repite. */
  hasta: string | null;
  /** Minutos antes del evento en que suena, primero el más cercano. */
  avisos: number[];
};

export type PlanParaCalendario = {
  id: string;
  title: string;
  starts_on: string;
  ends_on: string | null;
  times: string[];
  repeat_every: number | null;
  repeat_unit: UnidadRepeticion | null;
  repeat_from: "scheduled" | "completed";
  remind_days_before: number[];
};

type EventoDelPlan = { due_on: string; due_time: string | null; status: string };

const corta = (hora: string) => hora.slice(0, 5);
const enMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

/** Igual que la base: el 31 pasa al último día en los meses más cortos. */
export function reglaDeRepeticion(cada: number, unidad: UnidadRepeticion, inicio: string) {
  const [mes, dia] = [Number(inicio.slice(5, 7)), Number(inicio.slice(8, 10))];
  const base = `FREQ=${{ day: "DAILY", week: "WEEKLY", month: "MONTHLY", year: "YEARLY" }[unidad]};INTERVAL=${cada}`;
  const ultimo = (hasta: number) =>
    `;BYMONTHDAY=${[28, 29, 30, 31].filter((d) => d <= hasta).join(",")};BYSETPOS=-1`;
  if (unidad === "month" && dia > 28) return base + ultimo(dia);
  if (unidad === "year" && mes === 2 && dia === 29) return `${base};BYMONTH=2${ultimo(29)}`;
  return base;
}

/**
 * Lo que falta de un plan, desde hoy. Lista vacía: no hay una próxima fecha que agregar.
 * `eventos` son los del plan de hoy en adelante; lo ya marcado no se vuelve a pedir.
 */
export function vecesDelPlan(
  plan: PlanParaCalendario,
  eventos: EventoDelPlan[],
  { mascota, hoy, horaDeAviso }: { mascota: string; hoy: string; horaDeAviso: string },
): Vez[] {
  const vez = (dia: string, hora: string | null, regla: string | null): Vez => {
    // Sin hora fija va a la hora en que la persona pidió sus avisos.
    const aLaHora = corta(hora ?? horaDeAviso);
    return {
      uid: `${plan.id}-${hora ? corta(hora).replace(":", "") : "dia"}@manada`,
      titulo: `${plan.title} · ${mascota}`,
      ruta: `/cuidados/${plan.id}/toca`,
      dia,
      hora: aLaHora,
      regla,
      hasta: regla ? plan.ends_on : null,
      avisos: [...plan.remind_days_before]
        .sort((a, b) => a - b)
        .map((dias) => (dias ? dias * 1440 + enMinutos(aLaHora) - enMinutos(horaDeAviso) : 0)),
    };
  };

  const { repeat_every: cada, repeat_unit: unidad } = plan;
  if (!cada || !unidad || plan.repeat_from === "completed") {
    // Una sola vez, o la siguiente depende de cuándo se haga esta: solo va la fecha pendiente.
    return eventos
      .filter((e) => e.status === "pending" && e.due_on >= hoy)
      .map((e) => vez(e.due_on, e.due_time, null));
  }

  const resueltas = new Set(
    eventos.filter((e) => e.status !== "pending").map((e) => `${e.due_on} ${e.due_time && corta(e.due_time)}`),
  );
  const horas = plan.times.length ? plan.times : [null];
  return horas.flatMap((hora) => {
    // Siempre desde el inicio, como la base: 31 ene, 28 feb, 31 mar.
    for (let k = 0; ; k++) {
      const dia = sumarPeriodo(plan.starts_on, k * cada, unidad);
      if (plan.ends_on && dia > plan.ends_on) return [];
      if (dia < hoy || resueltas.has(`${dia} ${hora && corta(hora)}`)) continue;
      return [vez(dia, hora, reglaDeRepeticion(cada, unidad, plan.starts_on))];
    }
  });
}

const compacta = (dia: string, hora: string) => `${dia.replaceAll("-", "")}T${corta(hora).replace(":", "")}00`;
const utc = (fecha: Date) => `${fecha.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;

/** Minutos que la zona lleva de ventaja a UTC en ese instante: -300 en Lima. */
function desfase(zona: string, instante: Date) {
  const { dia, hora } = diaYHora(instante.toISOString(), zona);
  const enUtc = instante.toISOString();
  return Math.round((Date.parse(`${dia}T${hora}:00Z`) - Date.parse(`${enUtc.slice(0, 16)}:00Z`)) / 60_000);
}

const conSigno = (minutos: number) => {
  const m = Math.abs(minutos);
  return `${minutos < 0 ? "-" : "+"}${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}`;
};

const ANIOS_DE_ZONA = 5;

/** La zona horaria, con sus cambios de hora de los próximos años. En Lima no hay ninguno. */
function lineasDeZona(zona: string, desde: string) {
  const instante = (dia: string) => new Date(`${dia}T12:00:00Z`);
  let actual = desfase(zona, instante(desde));
  const lineas = ["BEGIN:VTIMEZONE", `TZID:${zona}`];
  const agregar = (tipo: string, inicio: string, antes: number, despues: number) =>
    lineas.push(
      `BEGIN:${tipo}`,
      `DTSTART:${inicio}`,
      `TZOFFSETFROM:${conSigno(antes)}`,
      `TZOFFSETTO:${conSigno(despues)}`,
      `END:${tipo}`,
    );
  agregar("STANDARD", compacta(desde, "00:00"), actual, actual);
  for (let n = 1; n <= 366 * ANIOS_DE_ZONA; n++) {
    const fin = instante(sumarDias(desde, n));
    const nuevo = desfase(zona, fin);
    if (nuevo === actual) continue;
    // El cambio ocurrió en las 24 horas anteriores: se busca su minuto.
    let [a, b] = [fin.getTime() - 86_400_000, fin.getTime()];
    while (b - a > 60_000) {
      const medio = Math.floor((a + b) / 120_000) * 60_000;
      if (desfase(zona, new Date(medio)) === actual) a = medio;
      else b = medio;
    }
    const local = new Date(b + actual * 60_000).toISOString();
    agregar(nuevo > actual ? "DAYLIGHT" : "STANDARD", compacta(local.slice(0, 10), local.slice(11, 16)), actual, nuevo);
    actual = nuevo;
  }
  return [...lineas, "END:VTIMEZONE"];
}

const escapar = (texto: string) =>
  texto.replace(/\s+/g, " ").trim().replace(/[\\;,]/g, (letra) => `\\${letra}`);

/** Ninguna línea pasa de 75 bytes; lo que sobra sigue en la próxima, después de un espacio. */
function plegar(linea: string) {
  const codificador = new TextEncoder();
  const partes = [""];
  let bytes = 0;
  for (const letra of linea) {
    const suma = codificador.encode(letra).length;
    if (bytes + suma > 75) {
      partes.push(" ");
      bytes = 1;
    }
    partes[partes.length - 1] += letra;
    bytes += suma;
  }
  return partes.join("\r\n");
}

/** `app` es la dirección de Manada, sin barra final. */
export function crearCalendario(veces: Vez[], { zona, app, ahora }: { zona: string; app: string; ahora: Date }) {
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Manada//Cuidados//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Manada",
    `X-WR-TIMEZONE:${zona}`,
    ...lineasDeZona(zona, hoyEn(zona, ahora)),
  ];
  for (const vez of veces) {
    const fin = new Date(Date.parse(`${vez.dia}T${vez.hora}:00Z`) + 15 * 60_000).toISOString();
    // UNTIL va en UTC: el final de ese día en la zona de la persona.
    const mediodia = vez.hasta && new Date(`${vez.hasta}T12:00:00Z`);
    const limite = mediodia && new Date(Date.parse(`${vez.hasta}T23:59:59Z`) - desfase(zona, mediodia) * 60_000);
    const enlace = app + vez.ruta;
    lineas.push(
      "BEGIN:VEVENT",
      `UID:${vez.uid}`,
      `DTSTAMP:${utc(ahora)}`,
      `DTSTART;TZID=${zona}:${compacta(vez.dia, vez.hora)}`,
      `DTEND;TZID=${zona}:${compacta(fin.slice(0, 10), fin.slice(11, 16))}`,
      ...(vez.regla ? [`RRULE:${vez.regla}${limite ? `;UNTIL=${utc(limite)}` : ""}`] : []),
      `SUMMARY:${escapar(vez.titulo)}`,
      `DESCRIPTION:Cuando lo hagas\\, márcalo en Manada: ${enlace}`,
      `URL:${enlace}`,
      // No ocupa la agenda: la persona sigue libre a esa hora.
      "TRANSP:TRANSPARENT",
      ...vez.avisos.flatMap((minutos) => [
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapar(vez.titulo)}`,
        `TRIGGER:${minutos ? "-" : ""}PT${minutos}M`,
        "END:VALARM",
      ]),
      "END:VEVENT",
    );
  }
  lineas.push("END:VCALENDAR");
  return `${lineas.map(plegar).join("\r\n")}\r\n`;
}

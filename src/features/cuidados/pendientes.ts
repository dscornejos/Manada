import { formatFecha } from "@/lib/fechas";
import { agrupar, porFechaYHora } from "./mes";
import { cuando, enLista, formatHora } from "./textos";

type Pendiente = {
  id: string;
  pet_id: string;
  plan_id: string;
  due_on: string;
  due_time: string | null;
  assigned_to: string | null;
  status: string;
  plan: { title: string };
};

type Contexto = {
  hoy: string;
  nombres: ReadonlyMap<string, string>;
  mascotas: { id: string; nombre: string }[];
};

export type PendientesDeMascota = { id: string; nombre: string; texto: string };

/** En WhatsApp, lo que va entre asteriscos sale en negrita: uno de más la rompería. */
const negrita = (texto: string) => `*${texto.replaceAll("*", "").trim()}*`;

/** Una línea por cuidado y responsable: "• Pastilla (8:00 a. m.): Mateo". */
function lineas(eventos: Pendiente[], { hoy, nombres }: Contexto) {
  const grupos = agrupar([...eventos].sort(porFechaYHora), (e) => `${e.plan_id} ${e.assigned_to}`);
  return [...grupos.values()].map((veces) => {
    const [{ due_on, due_time, assigned_to, plan }] = veces;
    const dia = due_on === hoy ? "" : cuando(due_on, hoy);
    const horas = veces.flatMap((e) => (e.due_time ? [formatHora(e.due_time)] : []));
    const detalle =
      veces.length === 1
        ? [dia, due_time && formatHora(due_time)].filter(Boolean).join(", ")
        : dia
          ? `${veces.length} veces, desde ${dia}`
          : enLista(horas);
    // A quien ya no está no se le puede pedir nada: hace falta alguien.
    const quien = (assigned_to && nombres.get(assigned_to)) || "¿quién se encarga?";
    return `• ${plan.title}${detalle && ` (${detalle})`}: ${quien}`;
  });
}

/** Lo que falta de cada mascota, listo para el mensaje. Sin las que no tienen nada pendiente. */
export function pendientesPorMascota(
  { atrasados, delDia }: { atrasados: Pendiente[]; delDia: Pendiente[] },
  ctx: Contexto,
): PendientesDeMascota[] {
  return ctx.mascotas.flatMap(({ id, nombre }) => {
    const faltan = (lista: Pendiente[]) => lista.filter((e) => e.pet_id === id && e.status === "pending");
    const partes = [
      ["Atrasado:", ...lineas(faltan(atrasados), ctx)],
      ["Para hoy:", ...lineas(faltan(delDia), ctx)],
    ].filter((parte) => parte.length > 1);
    return partes.length ? [{ id, nombre, texto: [negrita(nombre), ...partes.flat()].join("\n") }] : [];
  });
}

/** Con el filtro de una persona, el título lo dice: si no, parecería que eso es todo. */
export function tituloDePendientes(hoy: string, persona: string, nombres: ReadonlyMap<string, string>) {
  const fecha = formatFecha(hoy, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  if (persona === "todas") return `Pendientes de hoy, ${fecha}`;
  if (persona === "nadie") return `Pendientes sin responsable, ${fecha}`;
  return `Pendientes de ${nombres.get(persona) ?? "una persona"}, ${fecha}`;
}

export function mensajeDePendientes(titulo: string, mascotas: PendientesDeMascota[], url: string) {
  return [negrita(titulo), ...mascotas.map((m) => m.texto), `Márcalo aquí cuando lo hagas: ${url}`].join("\n\n");
}

/** Abre WhatsApp con el mensaje escrito; la persona elige a quién mandarlo. No envía nada solo. */
export const enlaceWhatsApp = (mensaje: string) => `https://wa.me/?text=${encodeURIComponent(mensaje)}`;

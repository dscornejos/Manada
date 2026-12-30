import type { CuidadoParaCalendario } from "./calendarioDatos";
import type { Contexto } from "./datos";
import type { Vez } from "./ics";
import { agrupar } from "./mes";
import { aLas, cuando, describirRegla, mayuscula, nombrar } from "./textos";

export type OpcionDeCalendario = {
  id: string;
  titulo: string;
  detalle: string;
  veces: Vez[];
  elegido: boolean;
};
export type GrupoDeCalendario = { id: string; mascota: string; opciones: OpcionDeCalendario[] };

function detalle({ plan, veces }: CuidadoParaCalendario, ctx: Pick<Contexto, "yo" | "hoy" | "nombres">, horaDeAviso: string) {
  if (!veces.length) {
    return plan.repeat_every && plan.repeat_from === "scheduled"
      ? "Ya no le quedan fechas."
      : "No tiene una fecha próxima. Si está atrasado, márcalo primero.";
  }
  const [{ dia, regla }] = veces;
  const fecha = mayuscula(cuando(dia, ctx.hoy));
  const horas = plan.times.map(aLas).join(" y ") || aLas(horaDeAviso);
  const partes = [
    regla ? describirRegla(plan) + (plan.times.length ? "" : ` ${aLas(horaDeAviso)}`) : `${fecha} ${horas}`,
  ];
  if (plan.repeat_from === "completed") partes.push("Solo la próxima vez, porque se cuenta desde que se hace");
  if (plan.assigned_to && plan.assigned_to !== ctx.yo) {
    partes.push(`Se encarga ${nombrar(plan.assigned_to, ctx.yo, ctx.nombres)}`);
  }
  if (!plan.remind_days_before.length) partes.push("No sonará: tiene los avisos apagados");
  // "8:00 a. m." ya termina en punto.
  return partes.map((p) => (p.endsWith(".") ? p : `${p}.`)).join(" ");
}

/** Vienen elegidos los que avisarían a esta persona: los suyos y los que no tienen responsable. */
export function opcionesDeCalendario(
  cuidados: CuidadoParaCalendario[],
  ctx: Pick<Contexto, "yo" | "hoy" | "nombres"> & { mascotas: { id: string; nombre: string }[] },
  horaDeAviso: string,
  uno?: string,
): GrupoDeCalendario[] {
  const porMascota = agrupar(cuidados, (c) => c.plan.pet_id);
  return ctx.mascotas
    .map((m) => ({
      id: m.id,
      mascota: m.nombre,
      opciones: (porMascota.get(m.id) ?? []).map((c) => ({
        id: c.plan.id,
        titulo: c.plan.title,
        detalle: detalle(c, ctx, horaDeAviso),
        veces: c.veces,
        elegido:
          c.veces.length > 0 &&
          (uno ? c.plan.id === uno : !c.plan.assigned_to || c.plan.assigned_to === ctx.yo),
      })),
    }))
    .filter((g) => g.opciones.length > 0);
}

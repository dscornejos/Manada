import { requireUser } from "@/lib/supabase/server";
import { leerContextoSinFotos, leerPlanes, type Plan } from "./datos";
import { vecesDelPlan, type Vez } from "./ics";

export type CuidadoParaCalendario = { plan: Plan; veces: Vez[] };

/** Los cuidados activos que la persona puede ver, con las fechas que irían a su calendario. */
export async function leerParaCalendario() {
  const { usuario, supabase } = await requireUser();
  const ctx = await leerContextoSinFotos();
  const [planes, perfil] = await Promise.all([
    leerPlanes(ctx.mascotas.map((m) => m.id)),
    supabase.from("profiles").select("reminder_time").eq("id", usuario.id).single(),
  ]);
  if (perfil.error) throw new Error(`No se pudo leer la hora de los avisos: ${perfil.error.message}`);

  const activos = planes.filter((p) => p.active);
  // Lo ya marcado de hoy en adelante, y la fecha pendiente de lo que no se repite en fechas fijas.
  const sinFechasFijas = activos.filter((p) => !p.repeat_every || p.repeat_from === "completed");
  const deHoyEnAdelante = () =>
    supabase.from("care_events").select("plan_id, due_on, due_time, status").gte("due_on", ctx.hoy).order("due_on");
  const [marcados, pendientes] = activos.length
    ? await Promise.all([
        deHoyEnAdelante().in("pet_id", ctx.mascotas.map((m) => m.id)).neq("status", "pending"),
        deHoyEnAdelante().in("plan_id", sinFechasFijas.map((p) => p.id)).eq("status", "pending"),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  const error = marcados.error ?? pendientes.error;
  if (error) throw new Error(`No se pudieron leer las fechas: ${error.message}`);

  const eventos = Map.groupBy([...marcados.data!, ...pendientes.data!], (e) => e.plan_id);
  const horaDeAviso = perfil.data.reminder_time.slice(0, 5);
  const nombres = new Map(ctx.mascotas.map((m) => [m.id, m.nombre]));
  return {
    ctx,
    horaDeAviso,
    cuidados: activos.map(
      (plan): CuidadoParaCalendario => ({
        plan,
        veces: vecesDelPlan(plan, eventos.get(plan.id) ?? [], {
          mascota: nombres.get(plan.pet_id)!,
          hoy: ctx.hoy,
          horaDeAviso,
        }),
      }),
    ),
  };
}

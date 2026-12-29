"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import type { Resultado } from "./acciones";
import { MAXIMO_JUNTOS, resumirDeshacer, resumirVarios, seMarcaSola } from "./atrasados";
import { leerContexto } from "./datos";
import { SIN_PERMISO } from "./errores";
import { agrupar } from "./mes";

const ids = z
  .array(z.uuid())
  .min(1)
  .max(MAXIMO_JUNTOS)
  .transform((lista) => [...new Set(lista)]);
const entradaVarios = z.object({ ids, estado: z.enum(["done", "skipped"]) });

const PLANES_A_LA_VEZ = 5;

type Fila = { id: string; plan_id: string };

/** Cada plan en orden, porque la base lo bloquea al calcular lo que sigue; varios planes a la vez. */
async function porPlan<T extends Fila>(filas: T[], hacer: (fila: T) => PromiseLike<void>) {
  const cola = [...agrupar(filas, (f) => f.plan_id).values()];
  await Promise.all(
    Array.from({ length: PLANES_A_LA_VEZ }, async () => {
      for (let suyas = cola.shift(); suyas; suyas = cola.shift()) {
        for (const fila of suyas) await hacer(fila);
      }
    }),
  );
}

/** Marca u omite varios atrasados. Las vacunas y lo que aún no pasó de fecha no entran aquí. */
export async function marcarVarios(entrada: z.input<typeof entradaVarios>): Promise<Resultado> {
  const { usuario, supabase } = await requireUser();
  const datos = entradaVarios.safeParse(entrada);
  if (!datos.success) return { ok: false, mensaje: `Elige entre 1 y ${MAXIMO_JUNTOS} cuidados.` };
  const { estado } = datos.data;

  const [{ hoy }, leidos] = await Promise.all([
    leerContexto(),
    supabase
      .from("care_events")
      .select("id, plan_id, due_on, status, plan:care_plans!inner(kind)")
      .in("id", datos.data.ids)
      .order("due_on")
      .order("due_time"),
  ]);
  if (leidos.error) {
    console.error("No se pudo leer lo atrasado:", leidos.error.code, leidos.error.message);
    return { ok: false, mensaje: "No pudimos guardar el cambio. Inténtalo otra vez." };
  }
  const pendientes = leidos.data.filter(
    (e) => e.status === "pending" && e.due_on < hoy && !seMarcaSola(e.plan.kind),
  );

  const deshacer: string[] = [];
  let yaEstaban = leidos.data.filter((e) => e.status !== "pending").length;
  let sinPermiso = 0;
  await porPlan(pendientes, async ({ id }) => {
    const { data, error } = await supabase.rpc("complete_care_event", { p_event_id: id, p_status: estado });
    if (error) {
      if (error.code === "42501") sinPermiso++;
      console.error("No se pudo marcar uno de varios:", error.code, error.message);
    } else if (data.done_by === usuario.id && data.status === estado) deshacer.push(id);
    else yaEstaban++;
  });
  revalidatePath("/", "layout");

  const fallidos = datos.data.ids.length - deshacer.length - yaEstaban;
  if (sinPermiso && sinPermiso === fallidos && !deshacer.length) return { ok: false, mensaje: SIN_PERMISO };
  return {
    ok: !fallidos,
    mensaje: resumirVarios(estado, { cambiados: deshacer.length, yaEstaban, fallidos }),
    deshacer: deshacer.length ? deshacer : undefined,
  };
}

/** Deshace lo que esta persona marcó. Lo que otra persona volvió a marcar después no se toca. */
export async function deshacerVarios(lista: string[]): Promise<Resultado> {
  const { usuario, supabase } = await requireUser();
  const datos = ids.safeParse(lista);
  if (!datos.success) return { ok: false, mensaje: "Este cuidado ya no existe. Actualiza la página." };

  // Primero lo último que se marcó: es lo que la base pide para deshacer.
  const { data, error } = await supabase
    .from("care_events")
    .select("id, plan_id")
    .in("id", datos.data)
    .eq("done_by", usuario.id)
    .neq("status", "pending")
    .order("done_at", { ascending: false });
  if (error) {
    console.error("No se pudo leer lo marcado:", error.code, error.message);
    return { ok: false, mensaje: "No pudimos deshacer. Inténtalo otra vez.", deshacer: datos.data };
  }

  let reabiertos = 0;
  const pendientes: string[] = [];
  await porPlan(data, async ({ id }) => {
    const { error } = await supabase.rpc("reopen_care_event", { p_event_id: id });
    if (!error) return void reabiertos++;
    pendientes.push(id);
    console.error("No se pudo deshacer uno de varios:", error.code, error.message);
  });
  revalidatePath("/", "layout");
  return {
    ok: !pendientes.length,
    mensaje: resumirDeshacer({ reabiertos, fallidos: pendientes.length }),
    deshacer: pendientes.length ? pendientes : undefined,
  };
}

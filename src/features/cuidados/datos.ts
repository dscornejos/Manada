import { cache } from "react";
import type { CollarColor } from "@/components/Collar";
import { hoyEn, sumarDias } from "@/lib/fechas";
import { firmarArchivos } from "@/lib/supabase/archivos";
import { requireUser } from "@/lib/supabase/server";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { agrupar, laQueToca } from "./mes";
import { diaYHora } from "./textos";

export type Mascota = {
  id: string;
  nombre: string;
  color: CollarColor;
  fotoUrl: string | null;
  rol: Enums<"member_role">;
  /** Quienes pueden marcar cuidados: dueños y cuidadores. */
  cuidadores: { id: string; nombre: string }[];
};

export type Contexto = {
  yo: string;
  hoy: string;
  timezone: string;
  nombres: ReadonlyMap<string, string>;
  /** Mascotas activas, por nombre. */
  mascotas: Mascota[];
};

export const puedeEditar = (mascota: Mascota) => mascota.rol !== "viewer";

function fallar(que: string, error: { code?: string; message: string }): never {
  throw new Error(`No se pudo leer ${que}: ${error.code ?? ""} ${error.message}`);
}

type MascotaSinFoto = Mascota & { foto: string | null; creada: string };

/** El contexto antes de firmar las fotos: alcanza para pedir los cuidados sin esperarlas. */
export const leerContextoSinFotos = cache(async () => {
  const { usuario, supabase } = await requireUser();
  const [perfiles, mascotas, miembros] = await Promise.all([
    supabase.from("profiles").select("id, display_name, timezone"),
    supabase
      .from("pets")
      .select("id, name, collar_color, photo_path, created_at")
      .is("archived_at", null)
      .order("name"),
    // A quien ya terminó su acceso no se le deja nada a cargo.
    supabase
      .from("pet_members")
      .select("pet_id, user_id, role")
      .or(`ends_on.is.null,ends_on.gte.${hoyEn("America/Lima")}`),
  ]);
  if (perfiles.error) fallar("los perfiles", perfiles.error);
  if (mascotas.error) fallar("las mascotas", mascotas.error);
  if (miembros.error) fallar("los miembros", miembros.error);

  const nombres = new Map(perfiles.data.map((p) => [p.id, p.display_name.trim() || "Sin nombre"]));
  const timezone = perfiles.data.find((p) => p.id === usuario.id)?.timezone ?? "America/Lima";

  const porMascota = agrupar(miembros.data, (m) => m.pet_id);
  return {
    yo: usuario.id,
    hoy: hoyEn(timezone),
    timezone,
    nombres,
    mascotas: mascotas.data.map((m): MascotaSinFoto => {
      const suyos = porMascota.get(m.id) ?? [];
      return {
        id: m.id,
        nombre: m.name,
        color: m.collar_color as CollarColor,
        fotoUrl: null,
        foto: m.photo_path,
        creada: m.created_at,
        rol: suyos.find((s) => s.user_id === usuario.id)?.role ?? "viewer",
        cuidadores: suyos
          .filter((s) => s.role !== "viewer")
          .map((s) => ({ id: s.user_id, nombre: nombres.get(s.user_id) ?? "Sin nombre" }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      };
    }),
  };
});

/** Quién mira, qué día es para esa persona y qué mascotas cuida. */
export const leerContexto = cache(async (): Promise<Contexto> => {
  const { usuario, supabase } = await requireUser();
  const base = await leerContextoSinFotos();
  const fotos = await firmarArchivos(
    supabase,
    usuario.id,
    base.mascotas.map((m) => m.foto),
  );
  return {
    ...base,
    mascotas: base.mascotas.map((m) => ({ ...m, fotoUrl: (m.foto && fotos.get(m.foto)) || null })),
  };
});

const CAMPOS_EVENTO =
  "id, plan_id, pet_id, due_on, due_time, assigned_to, status, done_by, done_at, note, plan:care_plans!inner(title, kind, active)";

export type Evento = Omit<Tables<"care_events">, "created_at"> & {
  plan: Pick<Tables<"care_plans">, "title" | "kind" | "active">;
};
export type Plan = Tables<"care_plans">;

type Pagina<T> = { data: T[] | null; error: { code?: string; message: string } | null };

const FILAS = 1000;

/** La API entrega 1000 filas por vez; sin esto se perderían cuidados sin avisar. */
async function leerTodo<T>(que: string, pagina: (desde: number, hasta: number) => PromiseLike<Pagina<T>>) {
  const filas: T[] = [];
  for (;;) {
    const { data, error } = await pagina(filas.length, filas.length + FILAS - 1);
    if (error || !data) fallar(que, error ?? { message: "sin datos" });
    filas.push(...data);
    if (data.length < FILAS) return filas;
  }
}

/** Todo lo que cae entre dos fechas, incluidas ambas. */
export async function leerEventos(mascotas: string[], desde: string, hasta: string): Promise<Evento[]> {
  if (!mascotas.length) return [];
  const { supabase } = await requireUser();
  return leerTodo("los cuidados", (a, b) =>
    supabase
      .from("care_events")
      .select(CAMPOS_EVENTO)
      .in("pet_id", mascotas)
      .gte("due_on", desde)
      .lte("due_on", hasta)
      .order("due_on")
      .order("id")
      .range(a, b),
  );
}

export const DIAS_PROXIMOS = 7;

/** Lo atrasado, lo de hoy (con lo que se marcó hoy) y lo de los próximos días. */
export async function leerHoy({ mascotas, hoy, timezone }: Contexto) {
  const ids = mascotas.map((m) => m.id);
  if (!ids.length) return { atrasados: [], deHoy: [], proximos: [] };
  const { supabase } = await requireUser();

  const [atrasados, desdeHoy, marcados] = await Promise.all([
    // De un cuidado terminado ya no se reclama lo atrasado.
    leerTodo<Evento>("lo atrasado", (a, b) =>
      supabase
        .from("care_events")
        .select(CAMPOS_EVENTO)
        .in("pet_id", ids)
        .eq("status", "pending")
        .eq("plan.active", true)
        .lt("due_on", hoy)
        .order("due_on", { ascending: false })
        .order("id")
        .range(a, b),
    ),
    leerEventos(ids, hoy, sumarDias(hoy, DIAS_PROXIMOS)),
    // Un día y algo hacia atrás alcanza para cualquier zona horaria.
    leerTodo<Evento>("lo marcado hoy", (a, b) =>
      supabase
        .from("care_events")
        .select(CAMPOS_EVENTO)
        .in("pet_id", ids)
        // Lo de mañana marcado hoy se queda en su día: aquí parecería que lo de hoy ya está.
        .lt("due_on", hoy)
        .gte("done_at", `${sumarDias(hoy, -1)}T00:00:00Z`)
        .order("id")
        .range(a, b),
    ),
  ]);

  return {
    atrasados,
    deHoy: [
      ...desdeHoy.filter((e) => e.due_on === hoy),
      ...marcados.filter((e) => e.done_at && diaYHora(e.done_at, timezone).dia === hoy),
    ],
    proximos: desdeHoy.filter((e) => e.due_on > hoy && e.status === "pending"),
  };
}

/** null si no existe o si la persona no puede verlo. */
export async function leerEvento(id: string): Promise<Evento | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("care_events")
    .select(CAMPOS_EVENTO)
    .eq("id", id)
    .maybeSingle();
  if (error) fallar("el cuidado", error);
  return data;
}

export async function leerPlanes(mascotas: string[]): Promise<Plan[]> {
  if (!mascotas.length) return [];
  const { supabase } = await requireUser();
  return leerTodo("los planes", (a, b) =>
    supabase
      .from("care_plans")
      .select("*")
      .in("pet_id", mascotas)
      .order("title")
      .order("id")
      .range(a, b),
  );
}

export async function leerPlan(id: string): Promise<Plan | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("care_plans").select("*").eq("id", id).maybeSingle();
  if (error) fallar("el plan", error);
  return data;
}

export const LIMITE_HISTORIAL = 30;
const LIMITE_PROXIMAS = 5;

/** El id de la vez que toca ahora. null si el plan no tiene ninguna fecha. */
export async function leerLaQueToca(planId: string, { hoy, timezone }: Contexto) {
  const { supabase } = await requireUser();
  const delPlan = () => supabase.from("care_events").select("id, due_on, due_time, status").eq("plan_id", planId);
  const [hasta, desde] = await Promise.all([
    delPlan().lte("due_on", hoy).order("due_on", { ascending: false }).limit(50),
    delPlan().gt("due_on", hoy).order("due_on").limit(50),
  ]);
  if (hasta.error) fallar("lo que toca", hasta.error);
  if (desde.error) fallar("lo que toca", desde.error);
  const { hora } = diaYHora(new Date().toISOString(), timezone);
  return laQueToca([...hasta.data, ...desde.data], hoy, hora)?.id ?? null;
}

/** Lo atrasado, las próximas veces y lo último que se marcó de un plan. */
export async function leerEventosDelPlan(planId: string, hoy: string) {
  const { supabase } = await requireUser();
  const delPlan = () => supabase.from("care_events").select(CAMPOS_EVENTO).eq("plan_id", planId);
  const [atrasados, proximos, historial] = await Promise.all([
    leerTodo<Evento>("lo atrasado", (a, b) =>
      delPlan().eq("status", "pending").lt("due_on", hoy).order("due_on", { ascending: false }).order("id").range(a, b),
    ),
    delPlan()
      .eq("status", "pending")
      .gte("due_on", hoy)
      .order("due_on")
      .order("due_time", { nullsFirst: false })
      .limit(LIMITE_PROXIMAS),
    delPlan().neq("status", "pending").order("done_at", { ascending: false }).limit(LIMITE_HISTORIAL),
  ]);
  if (proximos.error) fallar("lo próximo", proximos.error);
  if (historial.error) fallar("el historial", historial.error);
  return { atrasados, proximos: proximos.data as Evento[], historial: historial.data as Evento[] };
}

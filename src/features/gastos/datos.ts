import type { CollarColor } from "@/components/Collar";
import { hoyEn } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";
import { rangoMes, type Rol } from "./logica";

export const EXMIEMBRO = "Exmiembro";

export type Miembro = { id: string; nombre: string };
type MiembroConRol = Miembro & { rol: Rol };

export type Mascota = {
  id: string;
  nombre: string;
  color: CollarColor;
  archivada: boolean;
  /** El rol de la persona actual. */
  rol: Rol | undefined;
  miembros: MiembroConRol[];
};

/** Lo que necesitan todas las pantallas de gastos. Los errores van a error.tsx. */
export async function cargarContexto() {
  const { usuario, supabase } = await requireUser();

  const [mascotas, perfil] = await Promise.all([
    supabase
      .from("pets")
      .select("id, name, collar_color, archived_at, pet_members(user_id, role, profiles(display_name))")
      .order("name"),
    supabase.from("profiles").select("timezone").eq("id", usuario.id).maybeSingle(),
  ]);
  if (mascotas.error) throw new Error(`No se pudieron leer las mascotas: ${mascotas.error.message}`);
  if (perfil.error) throw new Error(`No se pudo leer el perfil: ${perfil.error.message}`);

  return {
    yo: usuario.id,
    supabase,
    hoy: hoyEn(perfil.data?.timezone ?? "America/Lima"),
    mascotas: mascotas.data.map(
      (m): Mascota => ({
        id: m.id,
        nombre: m.name,
        color: m.collar_color as CollarColor,
        archivada: m.archived_at !== null,
        rol: m.pet_members.find((p) => p.user_id === usuario.id)?.role,
        miembros: m.pet_members.map((p) => ({
          id: p.user_id,
          nombre: p.profiles?.display_name || "Sin nombre",
          rol: p.role,
        })),
      }),
    ),
  };
}

type Contexto = Awaited<ReturnType<typeof cargarContexto>>;

export async function cargarGastos({ supabase }: Contexto, mes: string, mascota?: string) {
  const { desde, antesDe } = rangoMes(mes);
  let consulta = supabase
    .from("expenses")
    .select("id, pet_id, amount, category, spent_on, paid_by, note, created_by")
    // La V1 solo anota soles; no se mezclan monedas en las sumas.
    .eq("currency", "PEN")
    .gte("spent_on", desde)
    .lt("spent_on", antesDe)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (mascota) consulta = consulta.eq("pet_id", mascota);

  const { data, error } = await consulta;
  if (error) throw new Error(`No se pudieron leer los gastos: ${error.message}`);
  return data;
}

/** Nombres de quienes pagaron, incluidos los que ya no cuidan a esa mascota. */
export async function cargarNombres({ supabase, mascotas }: Contexto, ids: (string | null)[]) {
  const nombres = new Map(mascotas.flatMap((m) => m.miembros.map((p) => [p.id, p.nombre])));
  const buscados = [...new Set(ids)].filter((id) => id !== null && !nombres.has(id)) as string[];
  if (buscados.length) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", buscados);
    if (error) throw new Error(`No se pudieron leer los nombres: ${error.message}`);
    for (const p of data) nombres.set(p.id, p.display_name || "Sin nombre");
  }
  return (id: string | null) => (id && nombres.get(id)) || EXMIEMBRO;
}

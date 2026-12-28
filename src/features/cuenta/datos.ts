import { requireUser } from "@/lib/supabase/server";
import { repartir, type Reparto } from "./logica";

/** Lanza si falla la consulta: con datos a medias se prometería algo falso. */
export async function leerReparto(): Promise<Reparto> {
  const { usuario, supabase } = await requireUser();
  // Los permisos ya limitan las dos consultas a sus mascotas, también las archivadas.
  const [mascotas, miembros] = await Promise.all([
    supabase.from("pets").select("id, name").order("name"),
    supabase.from("pet_members").select("pet_id, user_id, role"),
  ]);
  const error = mascotas.error ?? miembros.error;
  if (error) throw new Error(`No se pudieron leer las mascotas: ${error.message}`);
  return repartir(
    usuario.id,
    mascotas.data!.map((p) => ({ id: p.id, nombre: p.name })),
    miembros.data!.map((m) => ({ petId: m.pet_id, userId: m.user_id, rol: m.role })),
  );
}

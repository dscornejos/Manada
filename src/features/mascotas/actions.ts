"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { hoyDeLaPersona } from "./datos";
import {
  erroresPorCampo,
  esRutaDeMascota,
  esquemaMascota,
  esquemaPeso,
  esquemaRegistro,
  hoyDeLosCuidados,
  leerCampos,
  type Estado,
} from "./modelo";

/*
 * Los ids llegan del navegador: se validan y los permisos los decide la base.
 * Un update o delete sin permiso afecta cero filas, por eso se pide el id.
 */
const esId = (valor: unknown): valor is string => z.guid().safeParse(valor).success;

const NO_SE_PUDO = "No pudimos guardar. Revisa tu conexión e inténtalo otra vez.";
const SIN_PERMISO = "No pudimos hacer el cambio. Puede que tu rol ya no lo permita.";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

/**
 * Borrar un archivo que sobra no debe frenar a la persona; queda registrado.
 * No toca uno que otra fila de la mascota todavía usa.
 */
async function quitarArchivos(
  supabase: Supabase,
  petId: string,
  rutas: (string | null | undefined)[],
) {
  const candidatas = rutas.filter((r): r is string => Boolean(r));
  if (candidatas.length === 0) return;
  const [fotos, adjuntos] = await Promise.all([
    supabase.from("pets").select("photo_path").eq("id", petId),
    supabase.from("health_records").select("attachment_path").eq("pet_id", petId),
  ]);
  if (fotos.error || adjuntos.error) {
    console.error("No se revisó el uso de los archivos; se conservan.");
    return;
  }
  const enUso = new Set([
    ...fotos.data.map((f) => f.photo_path),
    ...adjuntos.data.map((a) => a.attachment_path),
  ]);
  const sobran = candidatas.filter((r) => !enUso.has(r));
  if (sobran.length === 0) return;
  // Sin permiso sobre un archivo no hay error: solo no aparece en lo borrado.
  const { data, error } = await supabase.storage.from("pets").remove(sobran);
  if (error || data.length < sobran.length) {
    console.error("Quedaron archivos sin borrar:", error?.message ?? sobran.join(", "));
  }
}

/** Todos los archivos bajo una carpeta, también los que estén en subcarpetas. */
async function listarArchivos(supabase: Supabase, carpeta: string): Promise<string[]> {
  const rutas: string[] = [];
  for (let desde = 0; ; desde += 100) {
    const { data, error } = await supabase.storage
      .from("pets")
      .list(carpeta, { limit: 100, offset: desde });
    if (error) throw new Error(error.message);
    for (const item of data) {
      const ruta = `${carpeta}/${item.name}`;
      if (item.id === null) rutas.push(...(await listarArchivos(supabase, ruta)));
      else rutas.push(ruta);
    }
    if (data.length < 100) return rutas;
  }
}

function falla(contexto: string, error: { message: string } | null, mensaje = NO_SE_PUDO): Estado {
  console.error(contexto, error?.message ?? "sin filas afectadas");
  return { mensaje };
}

const CAMPOS_MASCOTA = [
  "name",
  "species",
  "breed",
  "birth_date",
  "birth_date_approximate",
  "sex",
  "neutered",
  "diet_note",
  "collar_color",
];

export async function crearMascota(formData: FormData): Promise<Estado & { id?: string }> {
  const { supabase } = await requireUser();
  const datos = esquemaMascota(await hoyDeLaPersona()).safeParse(
    leerCampos(formData, CAMPOS_MASCOTA),
  );
  if (!datos.success) return { errores: erroresPorCampo(datos.error) };

  const d = datos.data;
  const { data, error } = await supabase.rpc("create_pet", {
    p_name: d.name,
    p_species: d.species,
    p_breed: d.breed ?? undefined,
    p_birth_date: d.birth_date ?? undefined,
    p_birth_date_approximate: d.birth_date !== null && d.birth_date_approximate,
    p_sex: d.sex,
    p_neutered: d.neutered ?? undefined,
    p_diet_note: d.diet_note ?? undefined,
    p_collar_color: d.collar_color,
  });
  if (error || !data) return falla("No se pudo crear la mascota:", error);

  revalidatePath("/mascotas", "layout");
  return { ok: true, id: data };
}

export async function cambiarMascota(petId: string, formData: FormData): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId)) return { mensaje: SIN_PERMISO };
  const datos = esquemaMascota(await hoyDeLaPersona()).safeParse(
    leerCampos(formData, CAMPOS_MASCOTA),
  );
  if (!datos.success) return { errores: erroresPorCampo(datos.error) };

  const nueva = String(formData.get("photo_path") ?? "");
  if (nueva && !esRutaDeMascota(nueva, petId)) return { mensaje: NO_SE_PUDO };
  const cambiaFoto = nueva !== "" || formData.get("quitar_foto") === "on";

  const antes = await supabase.from("pets").select("photo_path").eq("id", petId).maybeSingle();
  if (antes.error || !antes.data) return falla("No se pudo leer la mascota:", antes.error);

  const { data, error } = await supabase
    .from("pets")
    .update({
      ...datos.data,
      birth_date_approximate:
        datos.data.birth_date !== null && datos.data.birth_date_approximate,
      ...(cambiaFoto && { photo_path: nueva || null }),
    })
    .eq("id", petId)
    .select("id");
  if (error) return falla("No se pudo cambiar la mascota:", error);
  if (!data.length) return falla("No se pudo cambiar la mascota:", null, SIN_PERMISO);

  if (cambiaFoto) await quitarArchivos(supabase, petId, [antes.data.photo_path]);
  revalidatePath("/", "layout");
  return { ok: true, ir: `/mascotas/${petId}` };
}

/** La foto elegida al crear la mascota se sube cuando ya existe su carpeta. */
export async function guardarFoto(petId: string, ruta: string): Promise<boolean> {
  const { supabase } = await requireUser();
  if (!esId(petId) || !esRutaDeMascota(ruta, petId)) return false;
  const { data, error } = await supabase
    .from("pets")
    .update({ photo_path: ruta })
    .eq("id", petId)
    .select("id");
  if (error || !data.length) {
    falla("No se pudo guardar la foto:", error);
    return false;
  }
  revalidatePath("/", "layout");
  return true;
}

export async function archivarMascota(petId: string, archivar: boolean): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId)) return { mensaje: SIN_PERMISO };
  const { data, error } = await supabase
    .from("pets")
    .update({ archived_at: archivar ? new Date().toISOString() : null })
    .eq("id", petId)
    .select("id");
  if (error || !data.length) return falla("No se pudo archivar:", error, SIN_PERMISO);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function borrarMascota(petId: string): Promise<Estado> {
  const { usuario, supabase } = await requireUser();
  if (!esId(petId)) return { mensaje: SIN_PERMISO };

  // Los archivos se borran antes: sin la mascota ya nadie tiene permiso sobre ellos.
  // Por eso primero se confirma que quien pide borrar es dueño.
  const rol = await supabase
    .from("pet_members")
    .select("role")
    .eq("pet_id", petId)
    .eq("user_id", usuario.id)
    .maybeSingle();
  if (rol.data?.role !== "owner") return falla("No se pudo borrar:", rol.error, SIN_PERMISO);

  try {
    const archivos = await listarArchivos(supabase, petId);
    for (let i = 0; i < archivos.length; i += 100) {
      const borrado = await supabase.storage.from("pets").remove(archivos.slice(i, i + 100));
      if (borrado.error) return falla("No se pudieron borrar los archivos:", borrado.error);
    }
  } catch (error) {
    return falla("No se pudieron listar los archivos:", error as Error);
  }

  const { data, error } = await supabase.from("pets").delete().eq("id", petId).select("id");
  if (error || !data.length) return falla("No se pudo borrar la mascota:", error, SIN_PERMISO);
  revalidatePath("/", "layout");
  return { ok: true, ir: "/mascotas" };
}

export async function guardarRegistro(
  petId: string,
  registroId: string | null,
  formData: FormData,
): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId) || (registroId !== null && !esId(registroId))) return { mensaje: SIN_PERMISO };
  const datos = esquemaRegistro(await hoyDeLaPersona()).safeParse(
    leerCampos(formData, ["kind", "title", "occurred_on", "note"]),
  );
  if (!datos.success) return { errores: erroresPorCampo(datos.error) };

  const nuevo = String(formData.get("attachment_path") ?? "");
  if (nuevo && !esRutaDeMascota(nuevo, petId)) return { mensaje: NO_SE_PUDO };
  const ir = `/mascotas/${petId}/salud`;

  if (registroId === null) {
    const { error } = await supabase
      .from("health_records")
      .insert({ ...datos.data, pet_id: petId, attachment_path: nuevo || null });
    if (error) return falla("No se pudo agregar el registro:", error);
  } else {
    const cambiaAdjunto = nuevo !== "" || formData.get("quitar_adjunto") === "on";
    const antes = await supabase
      .from("health_records")
      .select("attachment_path")
      .eq("id", registroId)
      .maybeSingle();
    const { data, error } = await supabase
      .from("health_records")
      .update({ ...datos.data, ...(cambiaAdjunto && { attachment_path: nuevo || null }) })
      .eq("id", registroId)
      .eq("pet_id", petId)
      .select("id");
    if (error || !data.length) return falla("No se pudo cambiar el registro:", error, SIN_PERMISO);
    if (cambiaAdjunto) await quitarArchivos(supabase, petId, [antes.data?.attachment_path]);
  }

  revalidatePath(`/mascotas/${petId}`, "layout");
  return { ok: true, ir };
}

export async function borrarRegistro(petId: string, registroId: string): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId) || !esId(registroId)) return { mensaje: SIN_PERMISO };
  const { data, error } = await supabase
    .from("health_records")
    .delete()
    .eq("id", registroId)
    .eq("pet_id", petId)
    .select("attachment_path");
  if (error || !data.length) return falla("No se pudo borrar el registro:", error, SIN_PERMISO);
  await quitarArchivos(supabase, petId, [data[0].attachment_path]);
  revalidatePath(`/mascotas/${petId}`, "layout");
  return { ok: true, ir: `/mascotas/${petId}/salud` };
}

export async function guardarPeso(
  petId: string,
  pesoId: string | null,
  formData: FormData,
): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId) || (pesoId !== null && !esId(pesoId))) return { mensaje: SIN_PERMISO };
  const datos = esquemaPeso(await hoyDeLaPersona()).safeParse(
    leerCampos(formData, ["weighed_on", "kg"]),
  );
  if (!datos.success) return { errores: erroresPorCampo(datos.error) };
  const fila = { kg: datos.data.kg, weighed_on: datos.data.weighed_on! };

  if (pesoId === null) {
    const { error } = await supabase.from("weights").insert({ ...fila, pet_id: petId });
    if (error) return falla("No se pudo agregar el peso:", error);
  } else {
    const { data, error } = await supabase
      .from("weights")
      .update(fila)
      .eq("id", pesoId)
      .eq("pet_id", petId)
      .select("id");
    if (error || !data.length) return falla("No se pudo cambiar el peso:", error, SIN_PERMISO);
  }

  revalidatePath(`/mascotas/${petId}`, "layout");
  return { ok: true, ir: pesoId === null ? undefined : `/mascotas/${petId}/peso` };
}

export async function borrarPeso(petId: string, pesoId: string): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId) || !esId(pesoId)) return { mensaje: SIN_PERMISO };
  const { data, error } = await supabase
    .from("weights")
    .delete()
    .eq("id", pesoId)
    .eq("pet_id", petId)
    .select("id");
  if (error || !data.length) return falla("No se pudo borrar el peso:", error, SIN_PERMISO);
  revalidatePath(`/mascotas/${petId}`, "layout");
  return { ok: true, ir: `/mascotas/${petId}/peso` };
}

/**
 * Crea un plan de cuidado por cada plantilla elegida, con su primera fecha.
 * Si la persona lo pide, guarda en Salud la última vacuna que ya le pusieron.
 */
export async function agregarPlantillas(petId: string, formData: FormData): Promise<Estado> {
  const { supabase } = await requireUser();
  if (!esId(petId)) return { mensaje: SIN_PERMISO };

  const elegidas = formData.getAll("plantilla").filter(esId);
  if (elegidas.length === 0) return { mensaje: "Elige al menos un cuidado, u omite este paso." };

  const [mascota, planes] = await Promise.all([
    supabase.from("pets").select("species").eq("id", petId).maybeSingle(),
    supabase.from("care_plans").select("title").eq("pet_id", petId).eq("active", true),
  ]);
  if (!mascota.data || planes.error) {
    return falla("No se pudo leer la mascota:", mascota.error ?? planes.error);
  }
  const plantillas = await supabase
    .from("care_templates")
    .select("*")
    .eq("species", mascota.data.species)
    .in("id", elegidas);
  if (plantillas.error) return falla("No se pudieron leer las plantillas:", plantillas.error);

  const hoy = hoyDeLosCuidados();
  const puestos = new Set(planes.data.map((p) => p.title));
  const errores: Record<string, string> = {};
  const vacunas: { title: string; occurred_on: string }[] = [];
  const nuevos = plantillas.data
    .filter((p) => !puestos.has(p.title))
    .map((p) => {
      const campo = `fecha-${p.id}`;
      const fecha = String(formData.get(campo) ?? "");
      if (!z.iso.date().safeParse(fecha).success || fecha < hoy) {
        errores[campo] = "Elige hoy o una fecha futura.";
      } else if (fecha > "2100-12-31") {
        errores[campo] = "Revisa el año. Elige una fecha antes de 2101.";
      }
      // Sirve para calcular la próxima en pantalla; una futura es un error de dedo.
      const ultima = String(formData.get(`ultima-${p.id}`) ?? "");
      if (ultima > hoy) errores[`ultima-${p.id}`] = "La última vez no puede ser futura.";
      if (p.kind === "vaccine" && formData.get(`guardar-${p.id}`) === "on") {
        const vacuna = esquemaRegistro(hoy).safeParse({
          kind: "vaccine",
          title: String(formData.get(`vacuna-${p.id}`) ?? ""),
          occurred_on: ultima,
          note: "",
        });
        for (const { path, message } of vacuna.error?.issues ?? []) {
          errores[path[0] === "title" ? `vacuna-${p.id}` : `ultima-${p.id}`] ??= message;
        }
        if (vacuna.data?.occurred_on) {
          vacunas.push({ title: vacuna.data.title, occurred_on: vacuna.data.occurred_on });
        } else if (vacuna.data) errores[`ultima-${p.id}`] ??= "Elige la fecha.";
      }
      return {
        pet_id: petId,
        kind: p.kind,
        title: p.title,
        note: p.note,
        repeat_every: p.repeat_every,
        repeat_unit: p.repeat_unit,
        repeat_from: p.repeat_from,
        starts_on: fecha,
      };
    });
  if (Object.keys(errores).length > 0) return { errores };

  // Primero las vacunas, sin repetir las que ya están: así se puede reintentar si falla lo demás.
  if (vacunas.length > 0) {
    const antes = await supabase
      .from("health_records")
      .select("title, occurred_on")
      .eq("pet_id", petId)
      .eq("kind", "vaccine");
    if (antes.error) return falla("No se pudieron leer las vacunas:", antes.error);
    const clave = (v: { title: string; occurred_on: string | null }) => `${v.occurred_on} ${v.title}`;
    const anotadas = new Set(antes.data.map(clave));
    const faltan = vacunas.filter((v) => !anotadas.has(clave(v)));
    if (faltan.length > 0) {
      const { error } = await supabase
        .from("health_records")
        .insert(faltan.map((v) => ({ ...v, pet_id: petId, kind: "vaccine" as const })));
      if (error) return falla("No se pudieron guardar las vacunas:", error, SIN_PERMISO);
    }
  }
  if (nuevos.length > 0) {
    const { error } = await supabase.from("care_plans").insert(nuevos);
    if (error) return falla("No se pudieron agregar los cuidados:", error, SIN_PERMISO);
  }
  revalidatePath("/", "layout");
  return { ok: true, ir: `/mascotas/${petId}` };
}

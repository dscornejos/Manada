"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { conNext } from "@/lib/rutas";
import { getUser, requireUser } from "@/lib/supabase/server";
import { leerEstadias } from "./estadias";
import {
  esCodigoDeInvitacion,
  esquemaIndicaciones,
  esquemaPlazo,
  esquemaRol,
  esquemaRolInvitable,
  mensajeDePersonas,
  momentoDe,
  type Plazo,
} from "./roles";

export type Resultado = { ok: true } | { ok: false; error: string };
export type ResultadoInvitar = { ok: true; codigo: string } | { ok: false; error: string };

const REINTENTA = "No pudimos guardar el cambio. Inténtalo otra vez.";
const SIN_CAMBIO = "Eso ya cambió o no tienes permiso. Actualiza la página para ver cómo quedó.";

const esquemaMiembro = z.object({ petId: z.uuid(), userId: z.uuid() });

function fallo(que: string, error: { message: string; code?: string }, porDefecto = REINTENTA) {
  console.error(`${que}:`, error.code, error.message);
  return { ok: false as const, error: mensajeDePersonas(error, porDefecto) };
}

function refrescar(petId: string) {
  revalidatePath(`/mascotas/${petId}/personas`);
}

/** Lo que un dueño decide sobre el acceso de alguien. */
export type Acceso = { rol: string; plazo: Plazo | null; indicaciones: string };

const esquemaAcceso = z.object({ plazo: esquemaPlazo, indicaciones: esquemaIndicaciones });

export async function crearInvitacion(petId: string, acceso: Acceso): Promise<ResultadoInvitar> {
  const { supabase } = await requireUser();
  const datos = esquemaAcceso
    .extend({ petId: z.uuid(), rol: esquemaRolInvitable })
    .safeParse({ ...acceso, petId });
  if (!datos.success) return { ok: false, error: datos.error.issues[0].message };

  const { data, error } = await supabase.rpc("create_invitation", {
    p_pet_id: datos.data.petId,
    p_role: datos.data.rol,
    ...(datos.data.plazo && {
      p_starts_on: datos.data.plazo.desde,
      p_ends_on: datos.data.plazo.hasta,
      p_house_note: datos.data.indicaciones,
    }),
  });
  if (error) {
    return fallo("No se pudo crear la invitación", error, "No pudimos crear el link. Inténtalo otra vez.");
  }
  refrescar(datos.data.petId);
  return { ok: true, codigo: data[0].token };
}

export async function anularInvitacion(petId: string, invitacionId: string): Promise<Resultado> {
  const { supabase } = await requireUser();
  const datos = z.object({ petId: z.uuid(), id: z.uuid() }).safeParse({ petId, id: invitacionId });
  if (!datos.success) return { ok: false, error: REINTENTA };

  const { data, error } = await supabase
    .from("pet_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", datos.data.id)
    .eq("pet_id", datos.data.petId)
    .is("accepted_at", null)
    .select("id");
  if (error) return fallo("No se pudo anular la invitación", error);
  refrescar(datos.data.petId);
  return data.length ? { ok: true } : { ok: false, error: SIN_CAMBIO };
}

export async function cambiarAcceso(
  petId: string,
  userId: string,
  acceso: Acceso,
): Promise<Resultado> {
  const { usuario, supabase } = await requireUser();
  const datos = esquemaMiembro
    .extend({ ...esquemaAcceso.shape, rol: esquemaRol })
    .safeParse({ ...acceso, petId, userId });
  if (!datos.success) return { ok: false, error: datos.error.issues[0].message };

  // Un dueño nunca tiene fecha de fin, y sin fechas no hay indicaciones.
  const plazo = datos.data.rol === "owner" ? null : datos.data.plazo;
  const miembro = { pet_id: datos.data.petId, user_id: datos.data.userId };
  const { data, error } = await supabase
    .from("pet_members")
    .update({
      role: datos.data.rol,
      starts_on: plazo?.desde ?? null,
      ends_on: plazo?.hasta ?? null,
    })
    .match(miembro)
    .select("user_id, role");
  if (error) return fallo("No se pudo cambiar el acceso", error);
  if (!data.length) return { ok: false, error: SIN_CAMBIO };
  // El acceso ya cambió, aunque fallen las indicaciones.
  refrescar(datos.data.petId);

  // Uno mismo no tiene indicaciones, y al dejar de ser dueño ya no podría tocarlas.
  if (datos.data.userId !== usuario.id) {
    const nota =
      plazo && datos.data.indicaciones
        ? await supabase.from("house_notes").upsert({ ...miembro, body: datos.data.indicaciones })
        : await supabase.from("house_notes").delete().match(miembro);
    if (nota.error) {
      return fallo(
        "No se pudieron guardar las indicaciones",
        nota.error,
        "Guardamos el acceso, pero no las indicaciones. Inténtalo otra vez.",
      );
    }
  }
  return { ok: true };
}

export async function retirarPersona(petId: string, userId: string): Promise<Resultado> {
  const { supabase } = await requireUser();
  const datos = esquemaMiembro.safeParse({ petId, userId });
  if (!datos.success) return { ok: false, error: REINTENTA };

  const { data, error } = await supabase
    .from("pet_members")
    .delete()
    .eq("pet_id", datos.data.petId)
    .eq("user_id", datos.data.userId)
    .select("user_id");
  if (error) return fallo("No se pudo retirar a la persona", error);
  refrescar(datos.data.petId);
  return data.length ? { ok: true } : { ok: false, error: SIN_CAMBIO };
}

export async function salirDeMascota(petId: string): Promise<Resultado> {
  const { supabase } = await requireUser();
  const id = z.uuid().safeParse(petId);
  if (!id.success) return { ok: false, error: REINTENTA };
  // Con función: fuera de sus fechas, la persona no ve su propia fila y no podría borrarla.
  const { data, error } = await supabase.rpc("leave_pet", { p_pet_id: id.data });
  if (error) return fallo("No se pudo salir de la mascota", error);
  if (!data) return { ok: false, error: SIN_CAMBIO };
  revalidatePath("/", "layout");
  redirect("/mascotas");
}

export async function aceptarInvitacion(codigo: string): Promise<Resultado> {
  if (!esCodigoDeInvitacion(codigo)) {
    return { ok: false, error: mensajeDePersonas({ message: "invitation_invalid" }, "") };
  }
  // Si la sesión venció, vuelve a esta misma invitación después de entrar.
  if (!(await getUser())) redirect(conNext("/entrar", `/invitacion/${codigo}`));
  const { supabase } = await requireUser();

  const { data, error } = await supabase.rpc("accept_invitation", { p_token: codigo });
  if (error) {
    return fallo("No se pudo aceptar la invitación", error, "No pudimos unirte. Inténtalo otra vez.");
  }
  revalidatePath("/", "layout");
  const estadia = (await leerEstadias()).find((e) => e.petId === data);
  // Antes de que empiece no puede abrir la mascota: Hoy le dice qué día podrá.
  if (estadia) redirect(momentoDe(estadia, estadia.hoy) === "durante" ? `/mascotas/${data}` : "/hoy");
  redirect(`/mascotas/${data}/personas?bienvenida=1`);
}

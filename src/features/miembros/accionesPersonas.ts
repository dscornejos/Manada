"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { conNext } from "@/lib/rutas";
import { getUser, requireUser } from "@/lib/supabase/server";
import {
  esCodigoDeInvitacion,
  esquemaRol,
  esquemaRolInvitable,
  mensajeDePersonas,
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

export async function crearInvitacion(petId: string, rol: string): Promise<ResultadoInvitar> {
  const { supabase } = await requireUser();
  const datos = z.object({ petId: z.uuid(), rol: esquemaRolInvitable }).safeParse({ petId, rol });
  if (!datos.success) return { ok: false, error: datos.error.issues[0].message };

  const { data, error } = await supabase.rpc("create_invitation", {
    p_pet_id: datos.data.petId,
    p_role: datos.data.rol,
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

export async function cambiarRol(petId: string, userId: string, rol: string): Promise<Resultado> {
  const { supabase } = await requireUser();
  const datos = esquemaMiembro.extend({ rol: esquemaRol }).safeParse({ petId, userId, rol });
  if (!datos.success) return { ok: false, error: datos.error.issues[0].message };

  const { data, error } = await supabase
    .from("pet_members")
    .update({ role: datos.data.rol })
    .eq("pet_id", datos.data.petId)
    .eq("user_id", datos.data.userId)
    .select("user_id");
  if (error) return fallo("No se pudo cambiar el rol", error);
  refrescar(datos.data.petId);
  return data.length ? { ok: true } : { ok: false, error: SIN_CAMBIO };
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
  const { usuario } = await requireUser();
  const resultado = await retirarPersona(petId, usuario.id);
  if (!resultado.ok) return resultado;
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
  redirect(`/mascotas/${data}/personas?bienvenida=1`);
}

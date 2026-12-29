"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { hoyEn } from "@/lib/fechas";
import { requireUser } from "@/lib/supabase/server";
import { formatSoles } from "@/lib/moneda";
import { esquemaGasto, nombreMes } from "./logica";

const CAMPOS = ["mascota", "monto", "categoria", "fecha", "pagador", "nota"] as const;
type Campo = (typeof CAMPOS)[number];

export type EstadoGasto = {
  error?: string;
  errores?: Partial<Record<Campo, string>>;
  /** Aviso de que el gasto nuevo quedó guardado. */
  guardado?: string;
  /** Cuántos se guardaron sin salir de la pantalla: el formulario se vacía cuando sube. */
  guardados?: number;
};

const SIN_PERMISO = "Ya no puedes cambiar este gasto. Pide a un dueño que lo haga.";

function mensaje(error: { code?: string; message: string }): EstadoGasto {
  if (error.message === "payer_not_member") {
    return { errores: { pagador: "Esa persona ya no cuida a esta mascota. Elige a otra." } };
  }
  console.error("No se pudo guardar el gasto:", error.code, error.message);
  if (error.code === "42501") {
    return { error: "No puedes anotar gastos de esta mascota. Pide a un dueño que te dé permiso." };
  }
  return { error: "No pudimos guardar el gasto. Inténtalo otra vez." };
}

/** Crea un gasto o, si llega `id`, corrige ese. */
export async function guardarGasto(
  id: string | null,
  anterior: EstadoGasto,
  formData: FormData,
): Promise<EstadoGasto> {
  const estado = await guardar(id, formData);
  return { ...estado, guardados: (anterior.guardados ?? 0) + (estado.guardado ? 1 : 0) };
}

async function guardar(id: string | null, formData: FormData): Promise<EstadoGasto> {
  const { usuario, supabase } = await requireUser();
  const perfil = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", usuario.id)
    .maybeSingle();

  const entrada = esquemaGasto(hoyEn(perfil.data?.timezone ?? "America/Lima")).safeParse(
    Object.fromEntries(CAMPOS.map((campo) => [campo, String(formData.get(campo) ?? "")])),
  );
  if (!entrada.success) {
    const errores: EstadoGasto["errores"] = {};
    for (const problema of entrada.error.issues) {
      errores[problema.path[0] as Campo] ??= problema.message;
    }
    return { errores };
  }

  const { mascota, monto, categoria, fecha, pagador, nota } = entrada.data;
  if (id === null && pagador === null) return { errores: { pagador: "Elige quién pagó." } };
  const fila = { amount: monto, category: categoria, spent_on: fecha, paid_by: pagador, note: nota };

  const { data, error } =
    id === null
      ? await supabase
          .from("expenses")
          .insert({ ...fila, pet_id: mascota })
          .select("id")
      : await supabase.from("expenses").update(fila).eq("id", z.guid().parse(id)).select("id");

  if (error) return mensaje(error);
  if (!data.length) return { error: SIN_PERMISO };

  revalidatePath("/gastos", "layout");
  const mes = fecha.slice(0, 7);
  if (id === null) {
    return { guardado: `Guardado: ${formatSoles(monto)} en ${nombreMes(mes).toLowerCase()}.` };
  }
  redirect(`/gastos?mes=${mes}`, RedirectType.replace);
}

export async function borrarGasto(id: string): Promise<EstadoGasto> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", z.guid().parse(id))
    .select("spent_on");

  if (error) {
    console.error("No se pudo borrar el gasto:", error.code, error.message);
    return { error: "No pudimos borrar el gasto. Inténtalo otra vez." };
  }
  if (!data.length) return { error: SIN_PERMISO };

  revalidatePath("/gastos", "layout");
  redirect(`/gastos?mes=${data[0].spent_on.slice(0, 7)}`, RedirectType.replace);
}

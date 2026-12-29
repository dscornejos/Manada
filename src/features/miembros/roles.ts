import { z } from "zod";
import { formatFecha } from "@/lib/fechas";
import type { Database } from "@/lib/supabase/database.types";

export type Rol = Database["public"]["Enums"]["member_role"];

export const ROLES = ["owner", "caregiver", "viewer"] as const satisfies readonly Rol[];
/** Un link no puede dar el rol de dueño; se asciende a la persona después de que entra. */
export const ROLES_INVITABLES = ["caregiver", "viewer"] as const satisfies readonly Rol[];

export const ROL: Record<Rol, { nombre: string; puede: string }> = {
  owner: {
    nombre: "Dueño",
    puede: "Hace todo: edita el perfil, invita personas y cambia sus roles.",
  },
  caregiver: {
    nombre: "Cuidador",
    puede: "Marca y cambia los cuidados, y anota peso, salud y gastos.",
  },
  viewer: {
    nombre: "Solo lectura",
    puede: "Ve todo, incluidos los gastos, pero no cambia nada.",
  },
};

/** Para quien invita y para quien llega: qué cambia con cada rol, en palabras de todos los días. */
export const INVITADO = {
  caregiver: {
    resumen: "Podrá marcar los cuidados y anotar",
    podras: ["Ver qué le toca hoy", "Marcar lo que ya hiciste", "Saber quién lo hizo antes que tú"],
  },
  viewer: {
    resumen: "Podrá ver todo, sin cambiar nada",
    podras: ["Ver qué le toca hoy", "Saber quién ya lo hizo", "Ver su salud y sus gastos"],
  },
} as const satisfies Record<(typeof ROLES_INVITABLES)[number], { resumen: string; podras: readonly string[] }>;

export const esquemaRol = z.enum(ROLES, "Elige un rol.");
export const esquemaRolInvitable = z.enum(ROLES_INVITABLES, "Elige un rol.");

/** Un acceso por unos días. Las dos fechas cuentan completas, en hora de Lima, como en la base. */
export type Plazo = { desde: string; hasta: string };
export const ZONA_DE_LOS_PLAZOS = "America/Lima";
export const MAX_INDICACIONES = 2000;

/** null: sin fecha de fin. */
export const esquemaPlazo = z
  .object({ desde: z.iso.date("Elige desde qué día."), hasta: z.iso.date("Elige hasta qué día.") })
  .refine((p) => p.hasta >= p.desde, "El último día no puede ser antes del primero.")
  .nullable();
export const esquemaIndicaciones = z
  .string()
  .trim()
  .max(MAX_INDICACIONES, `Usa ${MAX_INDICACIONES} caracteres como máximo.`);

/** Las dos fechas vienen juntas o no vienen. */
export function plazoDe(fila: { starts_on: string | null; ends_on: string | null }): Plazo | null {
  return fila.starts_on && fila.ends_on ? { desde: fila.starts_on, hasta: fila.ends_on } : null;
}

export type Momento = "antes" | "durante" | "despues";

export function momentoDe({ desde, hasta }: Plazo, hoy: string): Momento {
  if (hoy < desde) return "antes";
  return hoy > hasta ? "despues" : "durante";
}

export const diaCorto = (fecha: string) => formatFecha(fecha, { day: "numeric", month: "long" });

/** "del 3 al 5 de enero", "del 30 de diciembre al 5 de enero" o "solo el 5 de enero" */
export function textoPlazo({ desde, hasta }: Plazo): string {
  if (desde === hasta) return `solo el ${diaCorto(hasta)}`;
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
  return `del ${mismoMes ? Number(desde.slice(8)) : diaCorto(desde)} al ${diaCorto(hasta)}`;
}

/** Traduce los errores de la base a una frase que diga qué hacer. */
export function mensajeDePersonas(
  error: { message?: string; code?: string },
  porDefecto: string,
): string {
  if (error.message === "last_owner") {
    return "Siempre debe quedar un dueño. Primero haz dueño a otra persona.";
  }
  if (error.message === "invitation_invalid") {
    return "Este link ya no sirve. Pide uno nuevo a quien te invitó.";
  }
  if (error.message === "stay_ended") return "Ese último día ya pasó. Elige otro.";
  if (error.code === "42501") return "Solo un dueño puede hacer esto. Pídele que lo haga por ti.";
  return porDefecto;
}

/** Los códigos son 64 caracteres hexadecimales; cualquier otra cosa no se consulta. */
export function esCodigoDeInvitacion(codigo: unknown): codigo is string {
  return typeof codigo === "string" && /^[0-9a-f]{64}$/.test(codigo);
}

/** `<pet_id>/<uuid>.<ext>`, sin subcarpetas ni rutas relativas. */
export function esRutaDeArchivo(ruta: string): boolean {
  return /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(ruta);
}

export function nombreVisible(nombre: string | null | undefined): string {
  return nombre?.trim() || "Sin nombre";
}

export function ordenarPersonas<T extends { nombre: string; rol: Rol }>(personas: T[]): T[] {
  return [...personas].sort(
    (a, b) =>
      ROLES.indexOf(a.rol) - ROLES.indexOf(b.rol) || a.nombre.localeCompare(b.nombre, "es"),
  );
}

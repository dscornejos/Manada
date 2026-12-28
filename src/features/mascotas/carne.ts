import { z } from "zod";
import { COLORES_COLLAR } from "@/components/Collar";
import { formatFecha } from "@/lib/fechas";

/** Lo que devuelve la base para el carné: lo ve cualquiera que tenga el link. */
const esquemaCarne = z.object({
  name: z.string(),
  species: z.enum(["dog", "cat", "other"]),
  breed: z.string().nullable(),
  sex: z.enum(["female", "male", "unknown"]),
  birth_date: z.iso.date().nullable(),
  birth_date_approximate: z.boolean(),
  collar_color: z.enum(COLORES_COLLAR),
  photo_path: z.string().nullable(),
  vaccines: z.array(z.object({ title: z.string(), date: z.iso.date().nullable() })),
  dewormings: z.array(
    z.object({
      title: z.string(),
      kind: z.enum(["deworming", "antiparasitic"]),
      date: z.iso.date(),
    }),
  ),
  upcoming: z.array(
    z.object({
      title: z.string(),
      kind: z.enum(["vaccine", "deworming", "antiparasitic"]),
      date: z.iso.date(),
    }),
  ),
});

export type DatosCarne = z.infer<typeof esquemaCarne>;

/** null si no hay carné. Lanza si la base devolvió algo inesperado. */
export function leerCarne(datos: unknown): DatosCarne | null {
  return datos === null ? null : esquemaCarne.parse(datos);
}

export const TIPOS_CARNE = {
  vaccine: "Vacuna",
  deworming: "Desparasitación",
  antiparasitic: "Antipulgas o garrapatas",
} as const;

/** Los códigos son 64 caracteres hexadecimales; cualquier otra cosa no se consulta. */
export function esCodigoDeCarne(codigo: string): boolean {
  return /^[0-9a-f]{64}$/.test(codigo);
}

/** Una fecha pasada no dice "vencida": solo que nadie la marcó en Manada. */
export function cuandoToca(fecha: string, hoy: string): string {
  if (fecha === hoy) return "Toca hoy";
  return `${fecha < hoy ? "Tocaba" : "Toca"} el ${formatFecha(fecha)}`;
}

export function estaVacio(carne: DatosCarne): boolean {
  return !carne.vaccines.length && !carne.dewormings.length && !carne.upcoming.length;
}

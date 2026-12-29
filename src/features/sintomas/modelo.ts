import { z } from "zod";
import { cuando, formatHora } from "@/features/cuidados/textos";
import { sumarDias } from "@/lib/fechas";
import type { Enums, Tables } from "@/lib/supabase/database.types";

export type Sintoma = Tables<"symptoms">;
export type TipoSintoma = Enums<"symptom_kind">;

/** Se leen solos ("Vomitó") o después del nombre ("Luna vomitó"). */
export const TIPOS_SINTOMA: Record<TipoSintoma, string> = {
  vomit: "Vomitó",
  diarrhea: "Tuvo diarrea",
  no_appetite: "No comió",
  low_energy: "Estuvo sin energía",
  itching: "Se rascó mucho",
  cough: "Tosió",
  limp: "Cojeó",
  other: "Otra cosa",
};
const TIPOS = Object.keys(TIPOS_SINTOMA) as TipoSintoma[];

type Nombrable = Pick<Sintoma, "kind" | "title">;

export const nombreSintoma = (s: Nombrable) => s.title ?? TIPOS_SINTOMA[s.kind];

/** "Luna vomitó"; lo escrito a mano va aparte: "Luna: estornudos con sangre". */
export function conMascota(mascota: string, s: Nombrable) {
  if (s.title) return `${mascota}: ${s.title}`;
  const nombre = TIPOS_SINTOMA[s.kind];
  return `${mascota} ${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}`;
}

/** "hoy, 3:20 p. m." */
export function momento(s: Pick<Sintoma, "occurred_on" | "occurred_at">, hoy: string) {
  const dia = cuando(s.occurred_on, hoy);
  return s.occurred_at ? `${dia}, ${formatHora(s.occurred_at)}` : dia;
}

export const veces = (n: number) => `${n} ${n === 1 ? "vez" : "veces"}`;

/** Mismo síntoma: igual tipo y, si se escribió a mano, igual texto sin fijarse en mayúsculas. */
export const claveSintoma = (s: Nombrable) =>
  `${s.kind} ${(s.title ?? "").trim().toLocaleLowerCase("es-PE")}`;

export const DIAS_RESUMEN = 30;

/** Cuántas veces pasó cada síntoma en los últimos 30 días, hoy incluido. Lo más repetido, primero. */
export function resumirSintomas(
  sintomas: Pick<Sintoma, "kind" | "title" | "occurred_on">[],
  hoy: string,
) {
  const desde = sumarDias(hoy, 1 - DIAS_RESUMEN);
  const grupos = new Map<string, { clave: string; nombre: string; veces: number; ultima: string }>();
  for (const s of sintomas) {
    if (s.occurred_on < desde || s.occurred_on > hoy) continue;
    const clave = claveSintoma(s);
    const grupo = grupos.get(clave);
    if (!grupo) grupos.set(clave, { clave, nombre: nombreSintoma(s), veces: 1, ultima: s.occurred_on });
    else {
      grupo.veces += 1;
      if (s.occurred_on > grupo.ultima) grupo.ultima = s.occurred_on;
    }
  }
  return [...grupos.values()].sort((a, b) => b.veces - a.veces || b.ultima.localeCompare(a.ultima));
}

/** `ahora` es el día y la hora ("HH:MM") de quien anota. */
export const esquemaSintoma = (ahora: { dia: string; hora: string }) =>
  z
    .object({
      kind: z.enum(TIPOS, "Elige qué pasó."),
      title: z.string().trim().max(80, "Usa 80 caracteres como máximo."),
      occurred_on: z
        .string()
        .refine((v) => z.iso.date().safeParse(v).success, "Elige la fecha.")
        .refine((v) => v >= "1900-01-01", "Revisa el año.")
        .refine((v) => v <= ahora.dia, "La fecha no puede ser futura."),
      occurred_at: z
        .string()
        .regex(/^(([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?)?$/, "Escribe una hora válida.")
        .transform((v) => v.slice(0, 5) || null),
      note: z
        .string()
        .trim()
        .max(1000, "Usa 1000 caracteres como máximo.")
        .transform((v) => v || null),
    })
    .superRefine((v, ctx) => {
      if (v.kind === "other" && !v.title) {
        ctx.addIssue({ code: "custom", path: ["title"], message: "Escribe qué pasó." });
      }
      if (v.occurred_on === ahora.dia && v.occurred_at && v.occurred_at > ahora.hora) {
        ctx.addIssue({ code: "custom", path: ["occurred_at"], message: "Esa hora aún no llega." });
      }
    })
    .transform((v) => ({ ...v, title: v.kind === "other" ? v.title : null }));

import { z } from "zod";
import { COLORES_COLLAR } from "@/components/Collar";
import { hoyEn } from "@/lib/fechas";
import type { Database } from "@/lib/supabase/database.types";
import { ordenarRaza } from "./razas";

type Tablas = Database["public"]["Tables"];
export type Mascota = Tablas["pets"]["Row"];
export type RegistroSalud = Tablas["health_records"]["Row"];
export type Peso = Tablas["weights"]["Row"];
export type Plantilla = Tablas["care_templates"]["Row"];
export type Rol = Database["public"]["Enums"]["member_role"];

export const ESPECIES = { dog: "Perro", cat: "Gato", other: "Otro" } as const;
export const SEXOS = { female: "Hembra", male: "Macho", unknown: "No sé" } as const;
export const TIPOS_SALUD = {
  allergy: "Alergia",
  condition: "Antecedente",
  vaccine: "Vacuna aplicada",
  visit: "Consulta",
} as const;
export const COLORES = {
  rojo: "Rojo",
  azul: "Azul",
  mostaza: "Mostaza",
  verde: "Verde",
  morado: "Morado",
  naranja: "Naranja",
} as const;

/** La base genera los cuidados con el día de Lima; una fecha anterior se saltaría. */
export const hoyDeLosCuidados = () => hoyEn("America/Lima");

export const puedeAgregar = (rol: Rol) => rol !== "viewer";

/** El dueño corrige todo; el cuidador, solo lo que anotó. */
export function puedeCorregir(rol: Rol, autor: string | null, yo: string) {
  return rol === "owner" || (rol === "caregiver" && autor === yo);
}

const opcional = (max: number, mensaje: string) =>
  z
    .string()
    .trim()
    .max(max, mensaje)
    .transform((v) => v || null);

/** "" (sin fecha) o un día real que no sea posterior a `hoy`. */
const fechaPasada = (hoy: string) =>
  z
    .string()
    .refine((v) => v === "" || z.iso.date().safeParse(v).success, "Escribe una fecha válida.")
    .refine((v) => v === "" || v >= "1900-01-01", "Revisa el año.")
    .refine((v) => v <= hoy, "La fecha no puede ser futura.")
    .transform((v) => v || null);

export const esquemaMascota = (hoy: string) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, "Escribe su nombre.")
      .max(60, "Usa 60 caracteres como máximo."),
    species: z.enum(["dog", "cat", "other"], "Elige la especie."),
    breed: opcional(80, "Usa 80 caracteres como máximo.").transform((v) => v && ordenarRaza(v)),
    birth_date: fechaPasada(hoy),
    birth_date_approximate: z.string().transform((v) => v === "on"),
    sex: z.enum(["female", "male", "unknown"], "Elige una opción."),
    neutered: z
      .enum(["", "si", "no"], "Elige una opción.")
      .transform((v) => (v === "" ? null : v === "si")),
    diet_note: opcional(1000, "Usa 1000 caracteres como máximo."),
    collar_color: z.enum(COLORES_COLLAR, "Elige un color."),
  });

export const esquemaRegistro = (hoy: string) =>
  z.object({
    kind: z.enum(["allergy", "condition", "vaccine", "visit"], "Elige el tipo."),
    title: z
      .string()
      .trim()
      .min(1, "Escribe de qué se trata.")
      .max(120, "Usa 120 caracteres como máximo."),
    occurred_on: fechaPasada(hoy),
    note: opcional(2000, "Usa 2000 caracteres como máximo."),
  });

export const esquemaPeso = (hoy: string) =>
  z.object({
    weighed_on: fechaPasada(hoy).refine((v) => v !== null, "Elige la fecha."),
    kg: z
      .string()
      .trim()
      .regex(/^\d{1,4}([.,]\d{1,2})?$/, "Escribe el peso en kilos, por ejemplo 4,5.")
      .transform((v) => Number(v.replace(",", ".")))
      .refine((v) => v > 0 && v <= 1000, "El peso debe estar entre 0,01 y 1000 kg."),
  });

export type Valores = Record<string, string>;
export type Errores = Record<string, string>;
export type Estado = { errores?: Errores; mensaje?: string; ok?: boolean; ir?: string };

/** Lee los campos de texto del formulario; lo que falte llega como "". */
export function leerCampos(formData: FormData, nombres: string[]): Valores {
  return Object.fromEntries(
    nombres.map((n) => {
      const valor = formData.get(n);
      return [n, typeof valor === "string" ? valor : ""];
    }),
  );
}

export function erroresPorCampo(error: z.ZodError): Errores {
  const errores: Errores = {};
  for (const problema of error.issues) errores[String(problema.path[0])] ??= problema.message;
  return errores;
}

/** Los archivos de una mascota viven en `<pet_id>/<uuid>.<ext>`. */
export function esRutaDeMascota(ruta: string, petId: string) {
  const [carpeta, archivo, ...resto] = ruta.split("/");
  return (
    carpeta === petId && resto.length === 0 && /^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(archivo ?? "")
  );
}

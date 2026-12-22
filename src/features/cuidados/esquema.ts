import { z } from "zod";
import { sumarDias } from "@/lib/fechas";

export const MAXIMO_HORAS = 6;
export const MAXIMO_AVISOS = 5;

function existe(fecha: string) {
  try {
    sumarDias(fecha, 0);
    return true;
  } catch {
    return false;
  }
}

const fecha = (vacia: string) =>
  z
    .string()
    .min(1, vacia)
    .refine((v) => v === "" || (existe(v) && v >= "2000-01-01" && v <= "2100-12-31"), {
      message: "Elige una fecha entre los años 2000 y 2100.",
    });

const vacioANulo = <T extends z.ZodType>(esquema: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), esquema.nullable());

const unicos = <T,>(valores: T[]) => [...new Set(valores)];

/** Valida el formulario y lo deja con los nombres de `care_plans`. */
export const esquemaPlan = z
  .object({
    kind: z.enum(
      ["vaccine", "deworming", "antiparasitic", "bath", "grooming", "medication", "vet_visit", "other"],
      "Elige un tipo de cuidado.",
    ),
    title: z.string().trim().min(1, "Escribe qué hay que hacer.").max(120, "Usa 120 caracteres como máximo."),
    note: vacioANulo(z.string().trim().max(1000, "Usa 1000 caracteres como máximo.")),
    starts_on: fecha("Elige la fecha."),
    times: z
      .array(z.string())
      .transform((horas) => unicos(horas.filter(Boolean).map((h) => h.slice(0, 5))).sort())
      .pipe(
        z
          .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Revisa las horas."))
          .max(MAXIMO_HORAS, `Pon ${MAXIMO_HORAS} horas como máximo.`),
      ),
    repite: z.enum(["no", "si"]).catch("no"),
    repeat_every: z.unknown(),
    repeat_unit: z.enum(["day", "week", "month", "year"]).catch("month"),
    repeat_from: z.enum(["scheduled", "completed"]).catch("scheduled"),
    ends_on: vacioANulo(fecha("Elige la fecha.")),
    remind_days_before: z
      .array(z.coerce.number().int().min(0).max(60))
      .transform((dias) => unicos(dias).sort((a, b) => a - b))
      .pipe(z.array(z.number()).max(MAXIMO_AVISOS, `Elige ${MAXIMO_AVISOS} avisos como máximo.`)),
    assigned_to: vacioANulo(z.uuid("Elige a alguien de la lista.")),
  })
  .transform(({ repite, repeat_every, ...plan }, ctx) => {
    if (repite === "no") {
      return {
        ...plan,
        repeat_every: null,
        repeat_unit: null,
        repeat_from: "scheduled" as const,
        ends_on: null,
      };
    }

    const cada = Number(repeat_every);
    const cadaValido = Number.isInteger(cada) && cada >= 1 && cada <= 365;
    if (!cadaValido) {
      ctx.addIssue({
        code: "custom",
        path: ["repeat_every"],
        message: "Escribe un número entero del 1 al 365.",
      });
    }
    if (plan.ends_on && plan.ends_on < plan.starts_on) {
      ctx.addIssue({
        code: "custom",
        path: ["ends_on"],
        message: "La fecha final debe ser igual o posterior a la primera.",
      });
    }
    if (plan.repeat_from === "completed" && plan.times.length > 1) {
      ctx.addIssue({
        code: "custom",
        path: ["times"],
        message: "Si se cuenta desde que se hace, deja una sola hora.",
      });
    }
    return { ...plan, repeat_every: cada };
  });

export type PlanValidado = z.output<typeof esquemaPlan>;
export type CampoPlan = keyof z.input<typeof esquemaPlan> | "pet_id";
export type ErroresPlan = Partial<Record<CampoPlan, string>>;

export function leerPlan(formData: FormData) {
  const texto = (nombre: string) => String(formData.get(nombre) ?? "");
  return esquemaPlan.safeParse({
    kind: texto("kind"),
    title: texto("title"),
    note: texto("note"),
    starts_on: texto("starts_on"),
    times: formData.getAll("times").map(String),
    repite: texto("repite"),
    repeat_every: texto("repeat_every"),
    repeat_unit: texto("repeat_unit"),
    repeat_from: texto("repeat_from"),
    ends_on: texto("ends_on"),
    remind_days_before: formData.getAll("remind_days_before").map(String),
    assigned_to: texto("assigned_to"),
  });
}

/** El primer error de cada campo. */
export function erroresPorCampo(error: z.ZodError): ErroresPlan {
  const errores: ErroresPlan = {};
  for (const { path, message } of error.issues) errores[path[0] as CampoPlan] ??= message;
  return errores;
}

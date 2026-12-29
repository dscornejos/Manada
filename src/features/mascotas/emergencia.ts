import { z } from "zod";
import type { Mascota } from "./modelo";

export const CAMPOS_EMERGENCIA = [
  "vet_name",
  "vet_phone",
  "clinic_name",
  "clinic_phone",
  "clinic_address",
] as const;

export type Emergencia = Pick<Mascota, (typeof CAMPOS_EMERGENCIA)[number]>;

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa ${max} caracteres como máximo.`)
    .transform((v) => v || null);

/** Un solo teléfono: con dos en el mismo campo, el botón marcaría un número que no existe. */
const telefono = z
  .string()
  .trim()
  .refine((v) => {
    const cifras = v.replace(/\D/g, "").length;
    return v === "" || (/^\+?[0-9 ()-]{6,25}$/.test(v) && cifras >= 6 && cifras <= 15);
  }, "Escribe un solo teléfono, por ejemplo 987 654 321.")
  .transform((v) => v || null);

export const esquemaEmergencia = z
  .object({
    vet_name: texto(80),
    vet_phone: telefono,
    clinic_name: texto(80),
    clinic_phone: telefono,
    clinic_address: texto(200),
  })
  .superRefine((d, ctx) => {
    if (d.vet_name && !d.vet_phone) {
      ctx.addIssue({ code: "custom", path: ["vet_phone"], message: "Falta el teléfono para llamar." });
    }
    if ((d.clinic_name || d.clinic_address) && !d.clinic_phone) {
      ctx.addIssue({
        code: "custom",
        path: ["clinic_phone"],
        message: "Falta el teléfono para llamar.",
      });
    }
  });

/** El enlace que abre el teléfono con el número puesto. */
export const enlaceLlamar = (numero: string) => `tel:${numero.replace(/[^\d+]/g, "")}`;

/** A quién llamar, en orden. Vacío si nadie anotó un teléfono. */
export function contactos(e: Emergencia) {
  return [
    {
      titulo: "Veterinario",
      nombre: e.vet_name,
      telefono: e.vet_phone,
      direccion: null,
    },
    {
      titulo: "Clínica de 24 horas",
      nombre: e.clinic_name,
      telefono: e.clinic_phone,
      direccion: e.clinic_address,
    },
  ].filter((c): c is typeof c & { telefono: string } => Boolean(c.telefono));
}

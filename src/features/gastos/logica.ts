import { z } from "zod";
import { formatFecha } from "@/lib/fechas";
import type { Database } from "@/lib/supabase/database.types";

export type Rol = Database["public"]["Enums"]["member_role"];
export type Categoria = Database["public"]["Enums"]["expense_category"];

export const CATEGORIAS: Record<Categoria, string> = {
  food: "Comida",
  vet: "Veterinario",
  medicine: "Medicinas",
  grooming: "Baño y peluquería",
  accessories: "Accesorios",
  other: "Otro",
};

const CLAVES = Object.keys(CATEGORIAS) as [Categoria, ...Categoria[]];

/** El monto que escribió la persona: "25", "25,50" o "1,234.50". null si no se entiende. */
export function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/\s|S\/\.?/gi, "");
  let normalizado: string;
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d{1,2})?$/.test(limpio)) normalizado = limpio.replaceAll(",", "");
  else if (/^\d+([.,]\d{1,2})?$/.test(limpio)) normalizado = limpio.replace(",", ".");
  else return null;

  const monto = Number(normalizado);
  // numeric(10, 2) en la base.
  return monto > 0 && monto < 100_000_000 ? monto : null;
}

/** El mes "YYYY-MM" de la URL. Si no sirve o es futuro, el actual. */
export function leerMes(valor: unknown, actual: string): string {
  return typeof valor === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(valor) && valor <= actual
    ? valor
    : actual;
}

export function mesVecino(mes: string, pasos: number): string {
  const [anio, numero] = mes.split("-").map(Number);
  return new Date(Date.UTC(anio, numero - 1 + pasos, 1)).toISOString().slice(0, 7);
}

export function rangoMes(mes: string) {
  return { desde: `${mes}-01`, antesDe: `${mesVecino(mes, 1)}-01` };
}

export function nombreMes(mes: string): string {
  const texto = formatFecha(`${mes}-01`, { month: "long", year: "numeric" });
  return texto.charAt(0).toLocaleUpperCase("es-PE") + texto.slice(1);
}

type Sumable = { amount: number; category: Categoria; paid_by: string | null };

/** Suma en céntimos para que 0.1 + 0.2 dé 0.30. */
export function totales(gastos: Sumable[]) {
  const categorias = new Map<Categoria, number>();
  const personas = new Map<string | null, number>();
  let total = 0;

  for (const { amount, category, paid_by } of gastos) {
    const centimos = Math.round(amount * 100);
    total += centimos;
    categorias.set(category, (categorias.get(category) ?? 0) + centimos);
    personas.set(paid_by, (personas.get(paid_by) ?? 0) + centimos);
  }

  const ordenar = <K>(mapa: Map<K, number>) =>
    [...mapa]
      .sort((a, b) => b[1] - a[1])
      .map(([clave, centimos]): [K, number] => [clave, centimos / 100]);

  return {
    total: total / 100,
    porCategoria: ordenar(categorias),
    porPersona: ordenar(personas),
  };
}

// La base decide; esto solo evita mostrar botones que fallarían.
export function puedeAgregar(rol: Rol | undefined): boolean {
  return rol === "owner" || rol === "caregiver";
}

export function puedeCorregir(rol: Rol | undefined, creadoPor: string | null, yo: string): boolean {
  return rol === "owner" || (rol === "caregiver" && creadoPor === yo);
}

function esFecha(texto: string) {
  try {
    formatFecha(texto);
    return true;
  } catch {
    return false;
  }
}

export function esquemaGasto(hoy: string) {
  return z.object({
    mascota: z.guid("Elige una mascota."),
    monto: z.string().transform((texto, ctx) => {
      const monto = leerMonto(texto);
      if (monto === null) {
        ctx.addIssue({ code: "custom", message: "Escribe un monto mayor que cero, como 25.50." });
        return z.NEVER;
      }
      return monto;
    }),
    categoria: z.enum(CLAVES, "Elige una categoría."),
    fecha: z
      .string()
      .refine(esFecha, { message: "Elige una fecha.", abort: true })
      .refine((fecha) => fecha >= "2000-01-01", "Elige una fecha desde el año 2000.")
      .refine((fecha) => fecha <= hoy, "La fecha no puede ser futura."),
    // Vacío solo al corregir un gasto cuyo pagador borró su cuenta.
    pagador: z.union([z.guid(), z.literal("").transform(() => null)], "Elige quién pagó."),
    nota: z
      .string()
      .trim()
      .max(500, "Usa 500 caracteres como máximo.")
      .transform((nota) => nota || null),
  });
}

// Textos y reglas de las plantillas de cuidados. Los datos viven en supabase/seed.sql.

export type Especie = "dog" | "cat" | "other";
export type TipoCuidado =
  | "vaccine"
  | "deworming"
  | "antiparasitic"
  | "bath"
  | "grooming"
  | "medication"
  | "vet_visit"
  | "other";
export type UnidadRepeticion = "day" | "week" | "month" | "year";

export const ETIQUETA_ESPECIE: Record<Especie, string> = {
  dog: "Perro",
  cat: "Gato",
  other: "Otra mascota",
};

export const ETIQUETA_TIPO: Record<TipoCuidado, string> = {
  vaccine: "Vacuna",
  deworming: "Desparasitación",
  antiparasitic: "Antipulgas",
  bath: "Baño",
  grooming: "Aseo",
  medication: "Medicina",
  vet_visit: "Visita al veterinario",
  other: "Otro",
};

// Los tipos que tratan la salud: su plantilla pide revisión veterinaria.
const TIPOS_DE_SALUD: ReadonlySet<TipoCuidado> = new Set([
  "vaccine",
  "deworming",
  "antiparasitic",
  "medication",
  "vet_visit",
]);

export function esDeSalud(tipo: TipoCuidado): boolean {
  return TIPOS_DE_SALUD.has(tipo);
}

/** Recordatorio general de la pantalla de cuidados sugeridos. */
export const AVISO_PLANTILLAS =
  "Son solo ideas. Las revisó una IA con guías generales y no reemplazan a tu veterinario.";

/** Aviso corto para una plantilla de salud que aún no revisó un veterinario. */
export function estadoRevision(tipo: TipoCuidado, revisadaPorVeterinario: boolean): string | null {
  if (!esDeSalud(tipo)) return null;
  return revisadaPorVeterinario
    ? "Revisada por un veterinario"
    : "No revisada por un veterinario. Confirma con el tuyo antes de seguirla.";
}

// Singular y plural de cada unidad, para decir "Cada 3 meses" o "Cada mes".
const UNIDAD: Record<UnidadRepeticion, { singular: string; plural: string }> = {
  day: { singular: "día", plural: "días" },
  week: { singular: "semana", plural: "semanas" },
  month: { singular: "mes", plural: "meses" },
  year: { singular: "año", plural: "años" },
};

/** "Cada mes", "Cada 3 meses", "Cada 2 semanas". Sin repetición, "Una sola vez". */
export function textoRepeticion(cada: number | null, unidad: UnidadRepeticion | null): string {
  if (cada === null || unidad === null) return "Una sola vez";
  if (!Number.isInteger(cada) || cada < 1) {
    throw new RangeError(`Repetición no válida: ${cada}`);
  }
  const { singular, plural } = UNIDAD[unidad];
  if (cada === 1) {
    // "Cada día", "Cada semana", "Cada mes", "Cada año"
    return `Cada ${singular}`;
  }
  return `Cada ${cada} ${plural}`;
}

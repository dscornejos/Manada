export type Membresia = { petId: string; userId: string; rol: "owner" | "caregiver" | "viewer" };
export type Mascota = { id: string; nombre: string };

export type Reparto = {
  /** Nadie más las cuida: se borran con la cuenta. */
  seBorran: Mascota[];
  /** Siguen con las demás personas. */
  siguen: Mascota[];
  /** Compartidas y sin otro dueño: hay que resolverlas antes. */
  faltaDueno: Mascota[];
};

export const PALABRA = "BORRAR";

/** Qué pasa con cada mascota si `yo` borra su cuenta. La base aplica la misma regla. */
export function repartir(yo: string, mascotas: Mascota[], miembros: Membresia[]): Reparto {
  const reparto: Reparto = { seBorran: [], siguen: [], faltaDueno: [] };
  for (const mascota of mascotas) {
    const suyos = miembros.filter((m) => m.petId === mascota.id);
    const otros = suyos.filter((m) => m.userId !== yo);
    const soyDueno = suyos.some((m) => m.userId === yo && m.rol === "owner");
    if (otros.length === 0) reparto.seBorran.push(mascota);
    else if (soyDueno && !otros.some((m) => m.rol === "owner")) reparto.faltaDueno.push(mascota);
    else reparto.siguen.push(mascota);
  }
  return reparto;
}

export function confirma(texto: unknown): boolean {
  return typeof texto === "string" && texto.trim().toUpperCase() === PALABRA;
}

/** "Luna", "Luna y Toby", "Luna, Toby y Misha" */
export function nombres(mascotas: Mascota[]): string {
  return new Intl.ListFormat("es", { type: "conjunction" }).format(mascotas.map((m) => m.nombre));
}

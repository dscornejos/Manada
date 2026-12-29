import { z } from "zod";
import type { TipoCuidado } from "@/features/cuidados/plantillas";
import { sumarDias } from "@/lib/fechas";
import type { Mascota } from "./modelo";

export type CuidadoDiario = {
  /** Nombre del campo en el formulario. */
  clave: string;
  titulo: string;
  tipo: TipoCuidado;
  hora: string;
  /** Si viene marcado al abrir la pantalla. */
  marcado: boolean;
};

const DESAYUNO: CuidadoDiario = { clave: "desayuno", titulo: "Desayuno", tipo: "other", hora: "07:00", marcado: true };
const CENA: CuidadoDiario = { clave: "cena", titulo: "Cena", tipo: "other", hora: "19:00", marcado: true };
const MEDICINA: CuidadoDiario = { clave: "medicina", titulo: "Medicina", tipo: "medication", hora: "08:00", marcado: false };

/** Lo de cada día según la especie. Las horas son un punto de partida: se cambian ahí mismo. */
export const RUTINAS: Record<Mascota["species"], CuidadoDiario[]> = {
  dog: [
    DESAYUNO,
    { clave: "paseo-manana", titulo: "Paseo de la mañana", tipo: "other", hora: "08:00", marcado: false },
    { clave: "paseo-tarde", titulo: "Paseo de la tarde", tipo: "other", hora: "18:00", marcado: true },
    CENA,
    MEDICINA,
  ],
  cat: [
    DESAYUNO,
    CENA,
    // Los títulos iguales a los de care_templates no se agregan dos veces.
    { clave: "arenero", titulo: "Limpiar el arenero", tipo: "other", hora: "20:00", marcado: false },
    MEDICINA,
  ],
  other: [
    { clave: "comida", titulo: "Revisar comida y agua", tipo: "other", hora: "08:00", marcado: true },
    MEDICINA,
  ],
};

/** El campo para algo que no está en la lista. */
export const OTRO = "otro";
export const campoHora = (clave: string) => `hora-${clave}`;

/** Una plantilla de todos los días ya se ofreció en la rutina. */
export const esDiaria = (p: { repeat_every: number | null; repeat_unit: string | null }) =>
  p.repeat_every === 1 && p.repeat_unit === "day";

const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export type PlanDiario = { kind: TipoCuidado; title: string; times: string[]; starts_on: string };

/**
 * Lee la rutina elegida. Si la hora de hoy ya pasó, el cuidado empieza mañana:
 * nadie debería empezar con algo atrasado.
 */
export function leerRutina(
  datos: FormData,
  especie: Mascota["species"],
  ahora: { hoy: string; hora: string },
): { planes: PlanDiario[]; errores: Record<string, string> } {
  const errores: Record<string, string> = {};
  const planes: PlanDiario[] = [];
  const elegidas = new Set(datos.getAll("rutina"));

  const agregar = (clave: string, titulo: string, tipo: TipoCuidado) => {
    const hora = esquemaHora.safeParse(datos.get(campoHora(clave)));
    if (!hora.success) {
      errores[campoHora(clave)] = "Escribe una hora, por ejemplo 08:00.";
      return;
    }
    planes.push({
      kind: tipo,
      title: titulo,
      times: [hora.data],
      starts_on: hora.data < ahora.hora ? sumarDias(ahora.hoy, 1) : ahora.hoy,
    });
  };

  for (const c of RUTINAS[especie]) if (elegidas.has(c.clave)) agregar(c.clave, c.titulo, c.tipo);

  if (elegidas.has(OTRO)) {
    const titulo = String(datos.get(OTRO) ?? "").trim();
    if (!titulo) errores[OTRO] = "Escribe qué hay que hacer.";
    else if (titulo.length > 120) errores[OTRO] = "Usa 120 caracteres como máximo.";
    else agregar(OTRO, titulo, "other");
  }
  return { planes, errores };
}

/** "Empezar con 1 cuidado", "Empezar con 3 cuidados". */
export const textoEmpezar = (cuantos: number) =>
  cuantos === 0 ? "Elige al menos uno" : `Empezar con ${cuantos} ${cuantos === 1 ? "cuidado" : "cuidados"}`;

/** "Desayuno", "Desayuno y Cena", "Desayuno, Cena y 3 más". */
export function resumenCuidados(titulos: string[]) {
  if (titulos.length <= 2) return titulos.join(" y ");
  return `${titulos[0]}, ${titulos[1]} y ${titulos.length - 2} más`;
}

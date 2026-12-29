import { sumarDias } from "@/lib/fechas";
import { cuando } from "@/features/cuidados/textos";

/** Pasado este plazo, quien ya marca cuidados no necesita que le recuerden invitar. */
const DIAS_PARA_INVITAR = 14;

export type Situacion = {
  petId: string;
  /** Día en que se agregó la mascota, "YYYY-MM-DD". */
  creada: string;
  tieneCuidados: boolean;
  yaMarco: boolean;
  /** Hay otra persona en la manada o un link esperando respuesta. */
  yaInvito: boolean;
  /** La vez que toca: la de hoy, la última atrasada o la próxima. */
  toca: { id: string; titulo: string; fecha: string } | null;
};

export type Paso = {
  id: "cuidados" | "marcar" | "invitar";
  titulo: string;
  detalle: string;
  hecho: boolean;
  /** Falta cuando el paso todavía no se puede hacer. */
  ir?: { href: string; texto: string };
};

export type Guia = { pasos: Paso[]; hechos: number; siguiente: Paso["id"] | null };

/** Los tres primeros pasos de una mascota. null cuando ya no hacen falta. */
export function armarGuia(s: Situacion, hoy: string): Guia | null {
  // Deshacer o terminar un cuidado no devuelve a nadie al primer paso.
  const conCuidados = s.tieneCuidados || s.yaMarco;
  if (s.yaMarco && (s.yaInvito || s.creada < sumarDias(hoy, -DIAS_PARA_INVITAR))) return null;

  const yaSePuede = s.toca !== null && s.toca.fecha <= hoy;
  const pasos: Paso[] = [
    {
      id: "cuidados",
      titulo: "Elige sus cuidados",
      detalle: "Vacunas, baños y lo que quieras recordar. Te damos ideas.",
      hecho: conCuidados,
      ir: { href: `/mascotas/${s.petId}/plantillas`, texto: "Elegir cuidados" },
    },
    {
      id: "marcar",
      titulo: "Marca el primero",
      detalle: !s.toca
        ? "Cuando lo hagas, queda anotado quién fue y a qué hora."
        : yaSePuede
          ? `${s.toca.titulo}: márcalo cuando lo hagas y todos lo verán.`
          : `${s.toca.titulo} toca ${cuando(s.toca.fecha, hoy)}. Ese día lo marcas en Hoy.`,
      hecho: s.yaMarco,
      ir: yaSePuede
        ? { href: `/cuidados/evento/${s.toca!.id}`, texto: "Ver el primero" }
        : undefined,
    },
    {
      id: "invitar",
      titulo: "Invita a alguien",
      detalle: "Quien te ayuda verá qué falta y qué ya está hecho.",
      hecho: s.yaInvito,
      ir: { href: `/mascotas/${s.petId}/personas?invitar=1`, texto: "Invitar a alguien" },
    },
  ];

  return {
    pasos,
    hechos: pasos.filter((p) => p.hecho).length,
    siguiente: pasos.find((p) => !p.hecho && p.ir)?.id ?? null,
  };
}

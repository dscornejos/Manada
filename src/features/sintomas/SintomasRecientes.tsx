import type { ReactNode } from "react";
import { FilaEnlace } from "@/components/Card";
import { agrupar } from "@/features/cuidados/mes";
import { EXMIEMBRO, mayuscula } from "@/features/cuidados/textos";
import { sumarDias } from "@/lib/fechas";
import { claveSintoma, conMascota, DIAS_RESUMEN, momento, veces, type Sintoma } from "./modelo";

/** Cuántos días se queda un síntoma en Hoy, contando el día en que pasó. */
const DIAS_EN_HOY = 3;

type Contexto = {
  hoy: string;
  nombres: ReadonlyMap<string, string>;
  mascotas: { id: string; nombre: string }[];
};

/** Una fila por síntoma, con la última vez y cuántas van. */
function FilaSintoma({ suyos, mascota, ctx }: { suyos: Sintoma[]; mascota: string; ctx: Contexto }) {
  const [ultimo] = suyos;
  const autor = (ultimo.created_by && ctx.nombres.get(ultimo.created_by)) || EXMIEMBRO;
  return (
    <FilaEnlace
      href={`/mascotas/${ultimo.pet_id}/sintomas`}
      title={conMascota(mascota, ultimo)}
      detail={[
        mayuscula(momento(ultimo, ctx.hoy)),
        `Lo anotó ${autor}`,
        suyos.length > 1 && `${veces(suyos.length)} en ${DIAS_RESUMEN} días`,
      ]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}

/**
 * Para Hoy: lo que pasó en estos días, dentro de la tarjeta de cada mascota y debajo de lo que
 * toca. Solo trae las mascotas con algo. `sintomas` son los últimos 30 días, lo más reciente primero.
 */
export function sintomasPorMascota(sintomas: Sintoma[], ctx: Contexto): ReadonlyMap<string, ReactNode> {
  const desde = sumarDias(ctx.hoy, 1 - DIAS_EN_HOY);
  const porMascota = agrupar(sintomas, (s) => s.pet_id);
  const filas = new Map<string, ReactNode>();
  for (const { id, nombre } of ctx.mascotas) {
    const recientes = [...agrupar(porMascota.get(id) ?? [], claveSintoma)].filter(
      ([, [ultimo]]) => ultimo.occurred_on >= desde,
    );
    if (recientes.length === 0) continue;
    filas.set(
      id,
      recientes.map(([clave, suyos]) => (
        <FilaSintoma key={clave} suyos={suyos} mascota={nombre} ctx={ctx} />
      )),
    );
  }
  return filas;
}

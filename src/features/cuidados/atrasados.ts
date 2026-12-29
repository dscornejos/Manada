import { agrupar, porFechaYHora } from "./mes";
import { esDeSalud, type TipoCuidado } from "./plantillas";
import { enLista } from "./textos";

/** Más de esto en una sola vez tardaría demasiado. */
export const MAXIMO_JUNTOS = 100;

type Atrasado = {
  id: string;
  plan_id: string;
  due_on: string;
  due_time: string | null;
  plan: { title: string; kind: TipoCuidado };
};

/** Una vacuna se marca sola: su fecha pasa a Salud y al carné. */
export const seMarcaSola = (tipo: TipoCuidado) => tipo === "vaccine";

/**
 * Lo atrasado de una mascota, por cuidado. Lo de salud va aparte porque dar por hecha una dosis que
 * nadie dio es peor que dejarla pendiente.
 */
export function separarAtrasados<T extends Atrasado>(eventos: T[]) {
  const juntables = eventos.filter((e) => !seMarcaSola(e.plan.kind)).sort(porFechaYHora);
  const planes = (lista: T[]) => [...agrupar(lista, (e) => e.plan_id).values()];
  return {
    rutina: planes(juntables.filter((e) => !esDeSalud(e.plan.kind))),
    salud: planes(juntables.filter((e) => esDeSalud(e.plan.kind))),
    vacunas: eventos.length - juntables.length,
  };
}

/** "Pastilla (2 veces) y Antipulgas", para confirmar lo de salud antes de marcarlo. */
export function nombrarElegidos(eventos: Atrasado[]) {
  return enLista(
    [...agrupar(eventos, (e) => e.plan_id).values()].map(
      (suyos) => suyos[0].plan.title + (suyos.length > 1 ? ` (${suyos.length} veces)` : ""),
    ),
  );
}

const cuidados = (n: number) => (n === 1 ? "1 cuidado" : `${n} cuidados`);

/** Cómo terminó marcar varios: lo que cambió, lo que otra persona ya había marcado y lo que falló. */
export function resumirVarios(
  estado: "done" | "skipped",
  { cambiados, yaEstaban, fallidos }: { cambiados: number; yaEstaban: number; fallidos: number },
) {
  const frases: string[] = [];
  if (cambiados) {
    const verbo =
      estado === "done"
        ? cambiados === 1 ? "marcado como hecho" : "marcados como hechos"
        : cambiados === 1 ? "omitido" : "omitidos";
    frases.push(`${cuidados(cambiados)} ${verbo}.`);
  }
  if (yaEstaban) frases.push(yaEstaban === 1 ? "1 ya estaba marcado." : `${yaEstaban} ya estaban marcados.`);
  if (fallidos) {
    frases.push(`No pudimos marcar ${fallidos}. ${fallidos === 1 ? "Sigue pendiente" : "Siguen pendientes"}: inténtalo otra vez.`);
  }
  return frases.join(" ");
}

export function resumirDeshacer({ reabiertos, fallidos }: { reabiertos: number; fallidos: number }) {
  const frases: string[] = [];
  if (reabiertos) {
    frases.push(`${cuidados(reabiertos)} ${reabiertos === 1 ? "volvió" : "volvieron"} a quedar ${reabiertos === 1 ? "pendiente" : "pendientes"}.`);
  }
  if (fallidos) {
    frases.push(
      fallidos === 1
        ? "No pudimos deshacer 1. Ábrelo desde Hoy para revisarlo."
        : `No pudimos deshacer ${fallidos}. Ábrelos desde Hoy para revisarlos.`,
    );
  }
  return frases.join(" ") || "No había nada por deshacer.";
}

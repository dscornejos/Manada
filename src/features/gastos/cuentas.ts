import type { Rol } from "./logica";

export type Integrante = { id: string; rol: Rol };

/** Lo que puso una persona y lo que le toca. `saldo` positivo: le deben; negativo: debe. */
export type Aporte = { id: string; puso: number; toca: number; saldo: number };
export type Deuda = { de: string; a: string; monto: number };

type Pagado = { amount: number; paid_by: string | null };

/** Orden fijo y sin idioma, para que todos vean los mismos céntimos. */
const porId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Entre quiénes se divide: lo guardado, si aún queda alguien; si no, dueños y cuidadores.
 * Quien es de solo lectura no entra hasta que alguien lo elija.
 */
export function quienesDividen(miembros: Integrante[], guardados: string[] = []): string[] {
  const vigentes = miembros.filter((m) => guardados.includes(m.id));
  return (vigentes.length ? vigentes : miembros.filter((m) => m.rol !== "viewer")).map((m) => m.id);
}

/**
 * Las cuentas de una mascota en un período, en partes iguales y todo en una misma moneda.
 * A quien pagó sin estar en `entre` se le devuelve todo. Lo que pagó alguien que ya no es
 * miembro queda en `fuera`: con esa persona no se puede arreglar aquí.
 */
export function sacarCuentas(gastos: Pagado[], miembros: string[], entre: string[]) {
  const puso = new Map(miembros.map((id) => [id, 0]));
  let dividido = 0;
  let fuera = 0;
  for (const { amount, paid_by } of gastos) {
    const centimos = Math.round(amount * 100);
    const antes = paid_by === null ? undefined : puso.get(paid_by);
    if (antes === undefined) {
      fuera += centimos;
    } else {
      puso.set(paid_by!, antes + centimos);
      dividido += centimos;
    }
  }

  // Los céntimos que sobran se reparten de a uno: 100 entre 3 es 33.34, 33.33 y 33.33.
  const partes = [...entre].sort(porId);
  const base = Math.floor(dividido / partes.length);
  const sobra = dividido % partes.length;
  const toca = new Map(partes.map((id, i) => [id, base + (i < sobra ? 1 : 0)]));

  const saldos = miembros
    .map((id) => ({ id, puso: puso.get(id)!, toca: toca.get(id) ?? 0 }))
    .map((p) => ({ ...p, saldo: p.puso - p.toca }))
    .filter((p) => p.puso > 0 || toca.has(p.id))
    .sort((a, b) => b.puso - a.puso || porId(a.id, b.id));

  return {
    dividido: dividido / 100,
    fuera: fuera / 100,
    aportes: saldos.map(
      (p): Aporte => ({ id: p.id, puso: p.puso / 100, toca: p.toca / 100, saldo: p.saldo / 100 }),
    ),
    deudas: arreglar(saldos),
  };
}

/** Pocos pagos que dejan a todos a mano: quien más debe le paga a quien más puso de más. */
function arreglar(saldos: { id: string; saldo: number }[]): Deuda[] {
  const mayorPrimero = (a: { id: string; resta: number }, b: { id: string; resta: number }) =>
    b.resta - a.resta || porId(a.id, b.id);
  const deben = saldos.filter((s) => s.saldo < 0).map((s) => ({ id: s.id, resta: -s.saldo }));
  const esperan = saldos.filter((s) => s.saldo > 0).map((s) => ({ id: s.id, resta: s.saldo }));
  deben.sort(mayorPrimero);
  esperan.sort(mayorPrimero);

  const deudas: Deuda[] = [];
  while (deben.length && esperan.length) {
    const monto = Math.min(deben[0].resta, esperan[0].resta);
    deudas.push({ de: deben[0].id, a: esperan[0].id, monto: monto / 100 });
    for (const lista of [deben, esperan]) {
      lista[0].resta -= monto;
      if (lista[0].resta === 0) lista.shift();
    }
  }
  return deudas;
}

/** "Ana", "Ana y Beto" o "Ana, Beto y Caro". */
export function enumerar(nombres: string[]): string {
  return new Intl.ListFormat("es", { type: "conjunction" }).format(nombres);
}

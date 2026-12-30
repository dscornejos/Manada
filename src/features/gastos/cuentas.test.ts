import { describe, expect, it } from "vitest";
import { enumerar, quienesDividen, sacarCuentas } from "./cuentas";

const pago = (paid_by: string | null, amount: number) => ({ paid_by, amount });

describe("quienesDividen", () => {
  const miembros = [
    { id: "ana", rol: "owner" },
    { id: "beto", rol: "caregiver" },
    { id: "caro", rol: "viewer" },
  ] as const;

  it("sin elegir, dueños y cuidadores", () => {
    expect(quienesDividen([...miembros])).toEqual(["ana", "beto"]);
  });

  it("respeta lo elegido y olvida a quien ya no está", () => {
    expect(quienesDividen([...miembros], ["ana", "caro"])).toEqual(["ana", "caro"]);
    expect(quienesDividen([...miembros], ["ana", "dani"])).toEqual(["ana"]);
    expect(quienesDividen([...miembros], ["dani"])).toEqual(["ana", "beto"]);
  });
});

describe("sacarCuentas", () => {
  it("dos personas en partes iguales", () => {
    const cuentas = sacarCuentas(
      [pago("ana", 120.5), pago("beto", 80)],
      ["ana", "beto"],
      ["ana", "beto"],
    );
    expect(cuentas).toEqual({
      dividido: 200.5,
      fuera: 0,
      aportes: [
        { id: "ana", puso: 120.5, toca: 100.25, saldo: 20.25 },
        { id: "beto", puso: 80, toca: 100.25, saldo: -20.25 },
      ],
      deudas: [{ de: "beto", a: "ana", monto: 20.25 }],
    });
  });

  it("reparte los céntimos que sobran, igual sin importar el orden", () => {
    const una = sacarCuentas([pago("beto", 100)], ["ana", "beto", "caro"], ["caro", "ana", "beto"]);
    const otra = sacarCuentas([pago("beto", 100)], ["caro", "beto", "ana"], ["beto", "ana", "caro"]);
    expect(una).toEqual(otra);
    expect(una.aportes.map((p) => [p.id, p.toca])).toEqual([
      ["beto", 33.33],
      ["ana", 33.34],
      ["caro", 33.33],
    ]);
    expect(una.deudas).toEqual([
      { de: "ana", a: "beto", monto: 33.34 },
      { de: "caro", a: "beto", monto: 33.33 },
    ]);
  });

  it("a quien pagó sin dividir se le devuelve todo", () => {
    const cuentas = sacarCuentas([pago("dani", 60)], ["ana", "beto", "dani"], ["ana", "beto"]);
    expect(cuentas.aportes[0]).toEqual({ id: "dani", puso: 60, toca: 0, saldo: 60 });
    expect(cuentas.deudas).toEqual([
      { de: "ana", a: "dani", monto: 30 },
      { de: "beto", a: "dani", monto: 30 },
    ]);
  });

  it("no nombra a quien ni puso ni divide", () => {
    const { aportes } = sacarCuentas([pago("ana", 10)], ["ana", "beto", "caro"], ["ana", "beto"]);
    expect(aportes.map((p) => p.id)).toEqual(["ana", "beto"]);
  });

  it("deja fuera lo que pagó un exmiembro", () => {
    const cuentas = sacarCuentas(
      [pago("ana", 50), pago(null, 30), pago("se-fue", 20)],
      ["ana", "beto"],
      ["ana", "beto"],
    );
    expect(cuentas).toMatchObject({ dividido: 50, fuera: 50 });
    expect(cuentas.deudas).toEqual([{ de: "beto", a: "ana", monto: 25 }]);
  });

  it("nadie debe si pusieron lo mismo o si paga una sola persona", () => {
    expect(
      sacarCuentas([pago("ana", 5), pago("beto", 5)], ["ana", "beto"], ["ana", "beto"]).deudas,
    ).toEqual([]);
    expect(sacarCuentas([pago("ana", 5)], ["ana", "beto"], ["ana"]).deudas).toEqual([]);
  });

  it("los pagos dejan a todos en cero", () => {
    const todos = ["a", "b", "c", "d", "e"];
    const gastos = [pago("a", 0.1), pago("b", 0.2), pago("c", 99.99), pago("b", 45.55), pago("e", 7)];
    const { aportes, deudas } = sacarCuentas(gastos, todos, ["a", "b", "c", "d"]);
    const saldos = new Map(aportes.map((p) => [p.id, Math.round(p.saldo * 100)]));
    for (const { de, a, monto } of deudas) {
      saldos.set(de, saldos.get(de)! + Math.round(monto * 100));
      saldos.set(a, saldos.get(a)! - Math.round(monto * 100));
    }
    expect([...saldos.values()]).toEqual([0, 0, 0, 0, 0]);
    expect(deudas.length).toBeLessThan(todos.length);
  });
});

it("enumera nombres en español", () => {
  expect(enumerar(["Ana"])).toBe("Ana");
  expect(enumerar(["Ana", "Beto", "Caro"])).toBe("Ana, Beto y Caro");
  expect(enumerar(["Ana", "Inés"])).toBe("Ana e Inés");
});

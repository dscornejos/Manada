import { describe, expect, it } from "vitest";
import { formatKg } from "./formato";
import { armarGrafico, masCercano } from "./graficoPeso";

// Como llegan de la base: del más reciente al más antiguo.
const pesos = (...filas: [string, number][]) => filas.map(([weighed_on, kg]) => ({ weighed_on, kg }));

describe("armarGrafico", () => {
  it("necesita pesajes de dos días distintos", () => {
    expect(armarGrafico([])).toBeNull();
    expect(armarGrafico(pesos(["2026-12-20", 12]))).toBeNull();
    expect(armarGrafico(pesos(["2026-12-20", 12], ["2026-12-20", 13]))).toBeNull();
  });

  it("va del más antiguo al más reciente y respeta la distancia entre fechas", () => {
    const { puntos } = armarGrafico(
      pesos(["2026-01-11", 12], ["2026-01-02", 11], ["2026-01-01", 10]),
    )!;
    expect(puntos.map((p) => p.kg)).toEqual([10, 11, 12]);
    expect(puntos.map((p) => p.x)).toEqual([0, 10, 100]);
  });

  it("de un mismo día usa lo último que se anotó", () => {
    const { puntos } = armarGrafico(
      pesos(["2026-01-11", 12.4], ["2026-01-11", 15], ["2026-01-01", 10]),
    )!;
    expect(puntos.map((p) => p.kg)).toEqual([10, 12.4]);
  });

  it("más peso queda más arriba, dentro de marcas redondas", () => {
    const { puntos, marcas } = armarGrafico(pesos(["2026-01-11", 13], ["2026-01-01", 10]))!;
    expect(marcas).toEqual([
      { kg: 10, y: 100 },
      { kg: 11, y: expect.closeTo(66.67, 1) },
      { kg: 12, y: expect.closeTo(33.33, 1) },
      { kg: 13, y: 0 },
    ]);
    expect(puntos.map((p) => p.y)).toEqual([100, 0]);
  });

  it("no exagera un cambio pequeño", () => {
    const { puntos } = armarGrafico(pesos(["2026-01-11", 20.1], ["2026-01-01", 20]))!;
    expect(puntos[0].y - puntos[1].y).toBeLessThan(10);
  });

  it("funciona con pesos iguales, mínimos y máximos", () => {
    for (const kg of [0.01, 4, 1000]) {
      const { puntos, marcas } = armarGrafico(pesos(["2026-01-11", kg], ["2026-01-01", kg]))!;
      expect(marcas.length).toBeGreaterThanOrEqual(2);
      expect(marcas.length).toBeLessThanOrEqual(5);
      expect(marcas[0].kg).toBeGreaterThanOrEqual(0);
      for (const { y } of puntos) {
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(100);
      }
    }
  });

  it("resume el cambio desde el primer pesaje", () => {
    expect(armarGrafico(pesos(["2026-01-11", 12.5], ["2026-01-01", 10]))!.tendencia).toBe(
      `Subió ${formatKg(2.5)} desde el 1 de enero de 2026`,
    );
    expect(armarGrafico(pesos(["2026-01-11", 9], ["2026-01-01", 10]))!.tendencia).toMatch(/^Bajó/);
    expect(armarGrafico(pesos(["2026-01-11", 10], ["2026-01-01", 10]))!.tendencia).toBe(
      "Sin cambios desde el 1 de enero de 2026",
    );
  });
});

it("masCercano elige el pesaje más próximo al dedo", () => {
  const puntos = [{ x: 0 }, { x: 10 }, { x: 100 }];
  expect(masCercano(puntos, -5)).toBe(0);
  expect(masCercano(puntos, 8)).toBe(1);
  expect(masCercano(puntos, 90)).toBe(2);
});

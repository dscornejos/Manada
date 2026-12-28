import { describe, expect, it } from "vitest";
import { enlaceHoy, resumenDeHoy } from "./enlaces";

describe("enlaceHoy", () => {
  const filtros = { mes: null, dia: null, persona: "todas" };

  it("no lleva filtros vacíos", () => {
    expect(enlaceHoy(filtros)).toBe("/hoy");
  });

  it("cambia uno y conserva los demás", () => {
    expect(enlaceHoy({ ...filtros, persona: "nadie" }, { mes: "2026-12", dia: "2026-12-28" })).toBe(
      "/hoy?mes=2026-12&dia=2026-12-28&persona=nadie",
    );
    expect(enlaceHoy({ mes: "2026-12", dia: "2026-12-28", persona: "todas" }, { mes: null })).toBe(
      "/hoy?dia=2026-12-28",
    );
  });
});

describe("resumenDeHoy", () => {
  it.each([
    [3, 2, 4, "Faltan 3 cuidados de hoy y hay 2 atrasados."],
    [1, 1, 1, "Falta 1 cuidado de hoy y hay 1 atrasado."],
    [1, 0, 2, "Falta 1 cuidado de hoy."],
    [0, 7, 0, "Hay 7 atrasados."],
    [0, 0, 2, "Todo lo de hoy está hecho."],
    [0, 0, 0, null],
  ])("faltan %i, atrasados %i, total %i", (faltan, atrasados, total, texto) => {
    expect(resumenDeHoy(faltan, atrasados, total)).toBe(texto);
  });
});

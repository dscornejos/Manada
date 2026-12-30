import { describe, expect, it } from "vitest";
import { desvio } from "./proxy";

describe("desvio", () => {
  it("lleva de la portada a Hoy solo a quien tiene sesión", () => {
    expect(desvio("/", "", true)).toBe("/hoy");
    expect(desvio("/", "", false)).toBeNull();
  });

  it("pide entrar en lo privado y recuerda a dónde iba", () => {
    expect(desvio("/gastos", "?mes=2026-12", false)).toBe("/entrar?next=%2Fgastos%3Fmes%3D2026-12");
    expect(desvio("/gastos", "", true)).toBeNull();
  });

  it("no toca las invitaciones, con sesión o sin ella", () => {
    expect(desvio("/invitacion/abc", "", true)).toBeNull();
    expect(desvio("/invitacion/abc", "", false)).toBeNull();
  });
});

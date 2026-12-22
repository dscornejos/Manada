import { describe, expect, it } from "vitest";
import { esDeSalud, estadoRevision, textoRepeticion } from "./plantillas";

describe("textoRepeticion", () => {
  it("dice cada cuánto se repite", () => {
    expect(textoRepeticion(1, "month")).toBe("Cada mes");
    expect(textoRepeticion(3, "month")).toBe("Cada 3 meses");
    expect(textoRepeticion(2, "week")).toBe("Cada 2 semanas");
    expect(textoRepeticion(1, "day")).toBe("Cada día");
    expect(textoRepeticion(1, "year")).toBe("Cada año");
  });

  it("dice que no se repite cuando no hay regla", () => {
    expect(textoRepeticion(null, null)).toBe("Una sola vez");
  });

  it("rechaza cantidades que no tienen sentido", () => {
    expect(() => textoRepeticion(0, "day")).toThrow(RangeError);
    expect(() => textoRepeticion(1.5, "week")).toThrow(RangeError);
  });
});

describe("estadoRevision", () => {
  it("marca como pendiente las plantillas de salud sin revisión", () => {
    expect(estadoRevision("vaccine", false)).toMatch(/^No revisada por un veterinario/);
    expect(estadoRevision("vet_visit", false)).toMatch(/^No revisada por un veterinario/);
  });

  it("confirma las plantillas de salud revisadas", () => {
    expect(estadoRevision("deworming", true)).toBe("Revisada por un veterinario");
  });

  it("no muestra aviso en plantillas que no son de salud", () => {
    expect(esDeSalud("bath")).toBe(false);
    expect(estadoRevision("grooming", false)).toBeNull();
  });
});

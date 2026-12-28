import { describe, expect, it } from "vitest";
import { cuandoToca, esCodigoDeCarne, estaVacio, leerCarne } from "./carne";

const CARNE = {
  name: "Luna",
  species: "dog",
  breed: null,
  sex: "female",
  birth_date: null,
  birth_date_approximate: false,
  collar_color: "azul",
  photo_path: null,
  vaccines: [],
  dewormings: [],
  upcoming: [],
};

describe("leerCarne", () => {
  it("distingue un link que no sirve de una respuesta rota", () => {
    expect(leerCarne(null)).toBeNull();
    expect(leerCarne(CARNE)).toEqual(CARNE);
    expect(() => leerCarne({ name: "Luna" })).toThrow();
  });

  it("descarta lo que no es del carné", () => {
    expect(leerCarne({ ...CARNE, diet_note: "privado" })).not.toHaveProperty("diet_note");
  });
});

it("cuandoToca compara con el día de hoy", () => {
  expect(cuandoToca("2026-12-28", "2026-12-28")).toBe("Toca hoy");
  expect(cuandoToca("2027-01-05", "2026-12-28")).toBe("Toca el 5 de enero de 2027");
  expect(cuandoToca("2026-12-01", "2026-12-28")).toBe("Tocaba el 1 de diciembre de 2026");
});

it("esCodigoDeCarne solo acepta 64 hexadecimales", () => {
  expect(esCodigoDeCarne("a1".repeat(32))).toBe(true);
  for (const malo of ["", "a1", "g".repeat(64), "A".repeat(64), `${"a".repeat(64)}\n`]) {
    expect(esCodigoDeCarne(malo)).toBe(false);
  }
});

it("estaVacio mira las tres listas", () => {
  const vacio = leerCarne(CARNE)!;
  expect(estaVacio(vacio)).toBe(true);
  expect(estaVacio({ ...vacio, vaccines: [{ title: "Rabia", date: null }] })).toBe(false);
});

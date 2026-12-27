import { expect, it } from "vitest";
import { buscarRazas, MESTIZO, ordenarRaza } from "./razas";

it("sugiere mientras se escribe, con pocas opciones", () => {
  expect(buscarRazas("go")[0]).toBe("Golden retriever");
  expect(buscarRazas("go")).not.toContain("Dogo argentino");
  expect(buscarRazas("retr")).toEqual(["Golden retriever", "Labrador retriever"]);
  for (const letra of "abcdefghijklmnopqrstuvwxyz") expect(buscarRazas(letra).length).toBeLessThanOrEqual(6);
});

it("no exige tildes y entiende otros nombres", () => {
  expect(buscarRazas("DOBERMAN")).toEqual(["Dóberman"]);
  expect(buscarRazas("poodle")).toEqual(["Caniche"]);
  expect(buscarRazas("viringo")).toEqual(["Perro sin pelo del Perú"]);
  expect(buscarRazas("xyz")).toEqual([]);
});

it("tiene en cuenta a los mestizos", () => {
  for (const texto of ["", "mes", "chusco", "sin raza"]) expect(buscarRazas(texto)[0]).toBe(MESTIZO);
});

it("guarda la raza con mayúscula inicial", () => {
  expect(ordenarRaza(" golden  RETRIEVER ")).toBe("Golden retriever");
  expect(ordenarRaza("pastor aleman")).toBe("Pastor alemán");
  expect(ordenarRaza("raza inventada")).toBe("Raza inventada");
  expect(ordenarRaza("")).toBe("");
});

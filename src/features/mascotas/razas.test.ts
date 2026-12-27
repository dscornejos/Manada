import { expect, it } from "vitest";
import { buscarRazas, MESTIZO, ordenarRaza } from "./razas";

it("sugiere mientras se escribe, con pocas opciones", () => {
  expect(buscarRazas("go", "dog")[0]).toBe("Golden retriever");
  expect(buscarRazas("go", "dog")).not.toContain("Dogo argentino");
  expect(buscarRazas("retr", "dog")).toEqual(["Golden retriever", "Labrador retriever"]);
  for (const letra of "abcdefghijklmnopqrstuvwxyz") expect(buscarRazas(letra, "dog").length).toBeLessThanOrEqual(6);
});

it("no exige tildes y entiende otros nombres", () => {
  expect(buscarRazas("DOBERMAN", "dog")).toEqual(["Dóberman"]);
  expect(buscarRazas("poodle", "dog")).toEqual(["Caniche"]);
  expect(buscarRazas("viringo", "dog")).toEqual(["Perro sin pelo del Perú"]);
  expect(buscarRazas("xyz", "dog")).toEqual([]);
});

it("tiene en cuenta a los mestizos", () => {
  for (const texto of ["", "mes", "chusco", "sin raza"]) expect(buscarRazas(texto, "dog")[0]).toBe(MESTIZO);
});

it("guarda la raza con mayúscula inicial", () => {
  expect(ordenarRaza(" golden  RETRIEVER ")).toBe("Golden retriever");
  expect(ordenarRaza("pastor aleman")).toBe("Pastor alemán");
  expect(ordenarRaza("raza inventada")).toBe("Raza inventada");
  expect(ordenarRaza("")).toBe("");
});

it("en gatos sugiere solo razas de gato", () => {
  expect(buscarRazas("sia", "cat")).toEqual(["Siamés"]);
  expect(buscarRazas("go", "cat")).toEqual([]);
  expect(buscarRazas("sphynx", "cat")).toEqual(["Esfinge"]);
  for (const texto of ["", "techero", "comun"]) expect(buscarRazas(texto, "cat")[0]).toBe(MESTIZO);
  expect(ordenarRaza("siames")).toBe("Siamés");
});

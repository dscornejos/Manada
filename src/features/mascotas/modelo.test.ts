import { describe, expect, it } from "vitest";
import { cambio, edad, formatKg } from "./formato";
import {
  erroresPorCampo,
  esRutaDeMascota,
  esquemaMascota,
  esquemaPeso,
  esquemaRegistro,
  puedeAgregar,
  puedeCorregir,
} from "./modelo";

const HOY = "2026-12-22";

const MASCOTA = {
  name: "  Toby ",
  species: "dog",
  breed: "",
  birth_date: "",
  birth_date_approximate: "",
  sex: "unknown",
  neutered: "",
  diet_note: "",
  collar_color: "azul",
};

describe("esquemaMascota", () => {
  it("limpia el nombre y deja en null lo vacío", () => {
    expect(esquemaMascota(HOY).parse(MASCOTA)).toMatchObject({
      name: "Toby",
      breed: null,
      birth_date: null,
      birth_date_approximate: false,
      neutered: null,
      diet_note: null,
    });
  });

  it("avisa cada campo mal puesto", () => {
    const resultado = esquemaMascota(HOY).safeParse({
      ...MASCOTA,
      name: " ",
      birth_date: "2026-12-23",
      collar_color: "rosa",
    });
    expect(Object.keys(erroresPorCampo(resultado.error!))).toEqual([
      "name",
      "birth_date",
      "collar_color",
    ]);
  });

  it("rechaza días que no existen", () => {
    expect(esquemaMascota(HOY).safeParse({ ...MASCOTA, birth_date: "2025-02-30" }).success).toBe(
      false,
    );
  });
});

describe("esquemaPeso", () => {
  it("acepta coma o punto", () => {
    expect(esquemaPeso(HOY).parse({ weighed_on: HOY, kg: "4,5" }).kg).toBe(4.5);
    expect(esquemaPeso(HOY).parse({ weighed_on: HOY, kg: "12.35" }).kg).toBe(12.35);
  });

  it.each(["0", "-1", "abc", "1001", "4,555", ""])("rechaza %j", (kg) => {
    expect(esquemaPeso(HOY).safeParse({ weighed_on: HOY, kg }).success).toBe(false);
  });

  it("pide la fecha", () => {
    expect(esquemaPeso(HOY).safeParse({ weighed_on: "", kg: "4" }).success).toBe(false);
  });
});

it("esquemaRegistro no exige fecha ni nota", () => {
  expect(
    esquemaRegistro(HOY).parse({ kind: "allergy", title: "Pollo", occurred_on: "", note: "" }),
  ).toEqual({ kind: "allergy", title: "Pollo", occurred_on: null, note: null });
});

it("los permisos siguen al rol", () => {
  expect(puedeAgregar("viewer")).toBe(false);
  expect(puedeCorregir("owner", "otra", "yo")).toBe(true);
  expect(puedeCorregir("caregiver", "yo", "yo")).toBe(true);
  expect(puedeCorregir("caregiver", "otra", "yo")).toBe(false);
  expect(puedeCorregir("viewer", "yo", "yo")).toBe(false);
});

it("solo acepta archivos de la carpeta de la mascota", () => {
  const id = "0b7c1f3e-2a4d-4c5e-9f10-112233445566";
  expect(esRutaDeMascota(`${id}/${id}.jpg`, id)).toBe(true);
  expect(esRutaDeMascota(`otra/${id}.jpg`, id)).toBe(false);
  expect(esRutaDeMascota(`${id}/x/${id}.jpg`, id)).toBe(false);
  expect(esRutaDeMascota(`${id}/../secreto`, id)).toBe(false);
});

describe("formato", () => {
  it("dice la edad", () => {
    expect(edad("2026-12-01", HOY)).toBe("Menos de 1 mes");
    expect(edad("2026-11-22", HOY)).toBe("1 mes");
    expect(edad("2026-01-23", HOY)).toBe("10 meses");
    expect(edad("2025-12-22", HOY)).toBe("1 año");
    expect(edad("2020-12-23", HOY)).toBe("5 años");
  });

  it("dice el cambio de peso", () => {
    expect(cambio(4.3, 4.1)).toBe(`Subió ${formatKg(0.2)}`);
    expect(cambio(4, 4.5)).toBe(`Bajó ${formatKg(0.5)}`);
    expect(cambio(4, 4)).toBe("Sin cambios");
  });
});

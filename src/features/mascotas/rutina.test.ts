import { describe, expect, it } from "vitest";
import { esDiaria, leerRutina, resumenCuidados, RUTINAS, textoEmpezar } from "./rutina";

const ahora = { hoy: "2026-12-31", hora: "12:00" };

function formulario(campos: [string, string][]) {
  const datos = new FormData();
  for (const [nombre, valor] of campos) datos.append(nombre, valor);
  return datos;
}

describe("leerRutina", () => {
  it("empieza hoy lo que falta y mañana lo que ya pasó", () => {
    const { planes, errores } = leerRutina(
      formulario([
        ["rutina", "desayuno"],
        ["hora-desayuno", "07:00"],
        ["rutina", "cena"],
        ["hora-cena", "19:30"],
      ]),
      "dog",
      ahora,
    );
    expect(errores).toEqual({});
    expect(planes).toEqual([
      { kind: "other", title: "Desayuno", times: ["07:00"], starts_on: "2027-01-01" },
      { kind: "other", title: "Cena", times: ["19:30"], starts_on: "2026-12-31" },
    ]);
  });

  it("ignora lo que no es de la especie y lo que no se eligió", () => {
    const datos = formulario([
      ["rutina", "paseo-tarde"],
      ["hora-paseo-tarde", "18:00"],
      ["hora-cena", "19:00"],
    ]);
    expect(leerRutina(datos, "cat", ahora).planes).toEqual([]);
  });

  it("acepta un cuidado propio y señala lo que falta", () => {
    const con = (otro: string, hora: string) =>
      leerRutina(formulario([["rutina", "otro"], ["otro", otro], ["hora-otro", hora]]), "other", ahora);
    expect(con("  Cepillar dientes ", "21:00").planes[0].title).toBe("Cepillar dientes");
    expect(con(" ", "21:00").errores).toHaveProperty("otro");
    expect(con("x".repeat(121), "21:00").errores).toHaveProperty("otro");
    expect(con("Agua", "").errores).toHaveProperty("hora-otro");
    expect(con("Agua", "25:00").errores).toHaveProperty("hora-otro");
  });
});

it("cada especie trae algo marcado y sin claves repetidas", () => {
  for (const rutina of Object.values(RUTINAS)) {
    expect(rutina.some((c) => c.marcado)).toBe(true);
    expect(new Set(rutina.map((c) => c.clave)).size).toBe(rutina.length);
  }
});

it("reconoce lo diario y cuenta en singular y plural", () => {
  expect(esDiaria({ repeat_every: 1, repeat_unit: "day" })).toBe(true);
  expect(esDiaria({ repeat_every: 1, repeat_unit: "week" })).toBe(false);
  expect(textoEmpezar(1)).toBe("Empezar con 1 cuidado");
  expect(textoEmpezar(3)).toBe("Empezar con 3 cuidados");
});

it("resume los cuidados del perfil", () => {
  expect(resumenCuidados(["Cena"])).toBe("Cena");
  expect(resumenCuidados(["Desayuno", "Cena"])).toBe("Desayuno y Cena");
  expect(resumenCuidados(["Desayuno", "Cena", "Baño", "Paseo"])).toBe("Desayuno, Cena y 2 más");
});

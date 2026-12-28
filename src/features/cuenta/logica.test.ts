import { describe, expect, it } from "vitest";
import { confirma, nombres, repartir, type Membresia } from "./logica";

const luna = { id: "luna", nombre: "Luna" };
const toby = { id: "toby", nombre: "Toby" };
const m = (petId: string, userId: string, rol: Membresia["rol"]): Membresia => ({ petId, userId, rol });

describe("repartir", () => {
  it("borra la que cuida sola y deja la que tiene otro dueño", () => {
    const r = repartir(
      "ana",
      [luna, toby],
      [m("luna", "ana", "owner"), m("toby", "ana", "owner"), m("toby", "beto", "owner")],
    );
    expect(r).toEqual({ seBorran: [luna], siguen: [toby], faltaDueno: [] });
  });

  it.each(["caregiver", "viewer"] as const)("pide otro dueño si solo queda un %s", (rol) => {
    const r = repartir("ana", [luna], [m("luna", "ana", "owner"), m("luna", "beto", rol)]);
    expect(r).toEqual({ seBorran: [], siguen: [], faltaDueno: [luna] });
  });

  it.each(["caregiver", "viewer"] as const)("un %s sale sin afectar a la mascota", (rol) => {
    const r = repartir("ana", [luna], [m("luna", "ana", rol), m("luna", "beto", "owner")]);
    expect(r.siguen).toEqual([luna]);
  });
});

it("confirma solo con la palabra, sin importar mayúsculas ni espacios", () => {
  expect(confirma(" borrar ")).toBe(true);
  for (const otro of ["", "borra", "sí", null, undefined]) expect(confirma(otro)).toBe(false);
});

it("une los nombres en español", () => {
  expect(nombres([luna])).toBe("Luna");
  expect(nombres([luna, toby])).toBe("Luna y Toby");
});

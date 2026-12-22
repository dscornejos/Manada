import { describe, expect, it } from "vitest";
import {
  esquemaGasto,
  leerMes,
  leerMonto,
  mesVecino,
  puedeAgregar,
  puedeCorregir,
  rangoMes,
  totales,
} from "./logica";

describe("leerMonto", () => {
  it.each([
    ["25", 25],
    ["25.5", 25.5],
    ["25,50", 25.5],
    ["S/ 1,234.50", 1234.5],
    ["S/. 25", 25],
    ["s/25", 25],
    ["1,234", 1234],
    [" 0.10 ", 0.1],
  ])("entiende %s", (texto, monto) => {
    expect(leerMonto(texto)).toBe(monto);
  });

  it.each(["", "0", "-5", "abc", "1.234,50", "12.345", "100000000", "1,23,4", "0,500"])(
    "rechaza %j",
    (texto) => {
      expect(leerMonto(texto)).toBeNull();
    },
  );
});

describe("meses", () => {
  it("usa el mes pedido solo si es válido y no es futuro", () => {
    expect(leerMes("2026-03", "2026-12")).toBe("2026-03");
    expect(leerMes("2026-13", "2026-12")).toBe("2026-12");
    expect(leerMes("2027-01", "2026-12")).toBe("2026-12");
    expect(leerMes(["2026-03"], "2026-12")).toBe("2026-12");
    expect(leerMes(undefined, "2026-12")).toBe("2026-12");
  });

  it("cruza el año", () => {
    expect(mesVecino("2026-01", -1)).toBe("2025-12");
    expect(mesVecino("2026-12", 1)).toBe("2027-01");
    expect(rangoMes("2026-12")).toEqual({ desde: "2026-12-01", antesDe: "2027-01-01" });
  });
});

describe("totales", () => {
  it("suma sin errores de decimales y ordena de mayor a menor", () => {
    const resultado = totales([
      { amount: 0.1, category: "food", paid_by: "ana" },
      { amount: 0.2, category: "food", paid_by: "beto" },
      { amount: 50, category: "vet", paid_by: "ana" },
      { amount: 5, category: "other", paid_by: null },
    ]);
    expect(resultado.total).toBe(55.3);
    expect(resultado.porCategoria).toEqual([
      ["vet", 50],
      ["other", 5],
      ["food", 0.3],
    ]);
    expect(resultado.porPersona).toEqual([
      ["ana", 50.1],
      [null, 5],
      ["beto", 0.2],
    ]);
  });
});

describe("permisos en pantalla", () => {
  it("solo lectura no agrega ni corrige", () => {
    expect(puedeAgregar("viewer")).toBe(false);
    expect(puedeCorregir("viewer", "yo", "yo")).toBe(false);
  });

  it("el cuidador corrige solo lo propio; el dueño, todo", () => {
    expect(puedeCorregir("caregiver", "yo", "yo")).toBe(true);
    expect(puedeCorregir("caregiver", "otra", "yo")).toBe(false);
    expect(puedeCorregir("owner", "otra", "yo")).toBe(true);
    expect(puedeCorregir(undefined, "yo", "yo")).toBe(false);
  });
});

describe("esquemaGasto", () => {
  const esquema = esquemaGasto("2026-12-21");
  const bueno = {
    mascota: "3f2b8c1a-1111-4222-8333-444455556666",
    monto: "12,50",
    categoria: "food",
    fecha: "2026-12-21",
    pagador: "3f2b8c1a-1111-4222-8333-444455557777",
    nota: "  ",
  };

  it("normaliza lo escrito", () => {
    expect(esquema.parse(bueno)).toMatchObject({ monto: 12.5, nota: null });
  });

  it.each([
    ["monto", "gratis"],
    ["categoria", ""],
    ["fecha", "2026-02-30"],
    ["fecha", "2026-12-22"],
    ["fecha", "1999-12-31"],
    ["mascota", ""],
    ["nota", "a".repeat(501)],
  ])("marca el campo %s", (campo, valor) => {
    const resultado = esquema.safeParse({ ...bueno, [campo]: valor });
    expect(resultado.error?.issues[0].path).toEqual([campo]);
  });
});

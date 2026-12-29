import { describe, expect, it } from "vitest";
import { armarResumen, separarMedicinas, type Medicina } from "./resumen";
import { crearPdf, soloImprimible } from "./resumenPdf";

const HOY = "2026-12-28";
const MASCOTA = {
  name: "Kira",
  species: "dog",
  breed: "Labrador",
  sex: "female",
  neutered: null,
  birth_date: "2022-03-01",
  birth_date_approximate: true,
} as const;

const medicina = (cambios: Partial<Medicina>): Medicina => ({
  title: "Pastilla",
  note: null,
  starts_on: "2026-12-01",
  ends_on: null,
  active: true,
  times: ["08:00:00"],
  repeat_every: 1,
  repeat_unit: "day",
  repeat_from: "scheduled",
  ultimaDosis: null,
  ...cambios,
});

const armar = (cambios: Partial<Parameters<typeof armarResumen>[0]> = {}) =>
  armarResumen({
    mascota: MASCOTA,
    registros: [],
    pesos: [],
    medicinas: [],
    sintomas: [],
    desparasitaciones: [],
    hoy: HOY,
    ...cambios,
  });
const seccion = (r: ReturnType<typeof armar>, titulo: string) =>
  r.secciones.find((s) => s.titulo === titulo)!;

describe("separarMedicinas", () => {
  const donde = (cambios: Partial<Medicina>) => {
    const { ahora, recientes } = separarMedicinas([medicina(cambios)], HOY);
    return ahora.length ? "ahora" : recientes.length ? "reciente" : "fuera";
  };
  it.each<[string, Partial<Medicina>, string]>([
    ["activa sin fin, aunque nadie marque", {}, "ahora"],
    ["termina hoy", { ends_on: HOY }, "ahora"],
    ["terminó ayer", { ends_on: "2026-12-27" }, "reciente"],
    ["terminó hace un año", { starts_on: "2025-11-01", ends_on: "2025-12-01" }, "fuera"],
    ["una sola vez, por venir", { repeat_every: null, repeat_unit: null, starts_on: "2027-01-02" }, "ahora"],
    ["una sola vez, ya pasó", { repeat_every: null, repeat_unit: null }, "reciente"],
    ["cortada con dosis marcadas", { active: false, ultimaDosis: "2026-12-20T13:00:00Z" }, "reciente"],
    ["cortada sin ninguna dosis", { active: false, ends_on: "2027-02-01" }, "fuera"],
  ])("%s", (_, cambios, esperado) => expect(donde(cambios)).toBe(esperado));
});

describe("armarResumen", () => {
  it("sin datos lo dice, sin afirmar que no tiene alergias", () => {
    const vacio = armar();
    expect(vacio.vacio).toBe(true);
    expect(seccion(vacio, "Alergias").vacio).toBe("No hay alergias anotadas.");
    expect(vacio.datos).toEqual([
      "Perro, Labrador, Hembra",
      "4 años. Nació cerca del 1 de marzo de 2022",
      "Esterilización: sin anotar",
    ]);
  });

  it("explica cómo y desde cuándo toma la medicina, con el día de Lima", () => {
    const r = armar({
      medicinas: [medicina({ note: "Media pastilla", ends_on: "2027-01-10", ultimaDosis: "2026-12-28T01:00:00Z" })],
    });
    expect(seccion(r, "Medicinas que toma").filas).toEqual([
      {
        titulo: "Pastilla",
        detalle:
          "Cada día a las 8:00\u00a0a.\u00a0m. Desde el 1 de diciembre de 2026. Hasta el 10 de enero de 2027. Última dosis marcada: 27 de diciembre de 2026.",
        nota: "Media pastilla",
      },
    ]);
  });

  it("junta los síntomas de los últimos 30 días y dice cuántas veces pasaron", () => {
    const vomito = (occurred_on: string, note: string | null = null) =>
      ({ kind: "vomit", title: null, occurred_on, note }) as const;
    const r = armar({
      sintomas: [
        { kind: "no_appetite", title: null, occurred_on: HOY, note: null },
        vomito("2026-12-27"),
        vomito("2026-12-24", "Comió pasto"),
        vomito("2026-10-01"),
      ],
    });
    expect(seccion(r, "Síntomas de los últimos 30 días").filas).toEqual([
      {
        titulo: "Vomitó: 2 veces",
        detalle: "27 de diciembre, 24 de diciembre",
        nota: "24 de diciembre: Comió pasto",
      },
      { titulo: "No comió: 1 vez", detalle: "28 de diciembre", nota: null },
    ]);
  });

  it("muestra lo más reciente y avisa cuánto falta", () => {
    const r = armar({
      registros: Array.from({ length: 7 }, (_, i) => ({
        kind: "visit" as const,
        title: `Consulta ${i}`,
        occurred_on: null,
        note: null,
      })),
      pesos: [
        { weighed_on: "2026-12-20", kg: 24.5 },
        { weighed_on: "2026-11-20", kg: 23 },
      ],
    });
    expect(seccion(r, "Últimas consultas").filas).toHaveLength(5);
    expect(seccion(r, "Últimas consultas").aviso).toBe("Se muestran los datos más recientes: 5 de 7.");
    expect(seccion(r, "Peso").aviso).toBeUndefined();
    expect(seccion(r, "Peso").filas[0].detalle).toBe("20 de diciembre de 2026. Subió 1.5 kg");
  });
});

it("soloImprimible conserva el español y quita lo que el PDF no puede escribir", () => {
  expect(soloImprimible("Ñandú: ¿comió? 🐶 ½ pastilla\r\nŁoś ā")).toBe("Ñandú: ¿comió?  ½ pastilla\nos a");
});

it("crearPdf agrega hojas solo cuando hacen falta", async () => {
  const hojas = async (r: ReturnType<typeof armar>) =>
    (await crearPdf(r)).toString("latin1").match(/\/Type \/Page\b(?!s)/g)!.length;
  expect(await hojas(armar())).toBe(1);
  const nota = "Texto largo de la nota. ".repeat(80);
  const largo = armar({
    registros: Array.from({ length: 10 }, (_, i) => ({
      kind: "condition" as const,
      title: `Antecedente ${i}`,
      occurred_on: HOY,
      note: nota,
    })),
  });
  expect(await hojas(largo)).toBeGreaterThan(2);
});

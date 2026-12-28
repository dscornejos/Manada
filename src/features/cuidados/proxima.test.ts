import { describe, expect, it } from "vitest";
import { preguntaUltimaVez, proximaVez } from "./proxima";

const HOY = "2026-12-28";
const ANUAL = { repeat_every: 1, repeat_unit: "year" } as const;

describe("proximaVez", () => {
  it("cuenta desde la última vez", () => {
    expect(proximaVez("2026-03-10", ANUAL, HOY)).toEqual({ fecha: "2027-03-10", tocaba: null });
  });

  it("si ya tocaba, propone hoy y dice cuándo era", () => {
    expect(proximaVez("2025-10-03", ANUAL, HOY)).toEqual({ fecha: HOY, tocaba: "2026-10-03" });
  });

  it("si toca justo hoy, no está atrasado", () => {
    expect(proximaVez("2025-12-28", ANUAL, HOY)).toEqual({ fecha: HOY, tocaba: null });
  });

  it.each(["", "0002-03-10", "2026-12-29"])("no calcula con %j", (ultima) => {
    expect(proximaVez(ultima, ANUAL, HOY)).toBeNull();
  });
});

describe("preguntaUltimaVez", () => {
  it("no pregunta por lo diario ni por lo que no se repite", () => {
    expect(preguntaUltimaVez(ANUAL)).toBe(true);
    expect(preguntaUltimaVez({ repeat_every: 1, repeat_unit: "day" })).toBe(false);
    expect(preguntaUltimaVez({ repeat_every: null, repeat_unit: null })).toBe(false);
  });
});

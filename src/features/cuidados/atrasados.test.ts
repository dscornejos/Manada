import { describe, expect, it } from "vitest";
import { nombrarElegidos, resumirDeshacer, resumirVarios, separarAtrasados } from "./atrasados";
import type { TipoCuidado } from "./plantillas";

const vez = (plan_id: string, kind: TipoCuidado, due_on: string) => ({
  id: `${plan_id}-${due_on}`,
  plan_id,
  due_on,
  due_time: null,
  plan: { title: plan_id, kind },
});

describe("separarAtrasados", () => {
  it("aparta lo de salud, deja fuera las vacunas y ordena por fecha", () => {
    const { rutina, salud, vacunas } = separarAtrasados([
      vez("Pastilla", "medication", "2026-12-20"),
      vez("Paseo", "other", "2026-12-21"),
      vez("Paseo", "other", "2026-12-19"),
      vez("Rabia", "vaccine", "2026-12-01"),
      vez("Antipulgas", "antiparasitic", "2026-12-02"),
    ]);
    expect(rutina.map((v) => v.map((e) => e.id))).toEqual([["Paseo-2026-12-19", "Paseo-2026-12-21"]]);
    expect(salud.map((v) => v[0].plan_id)).toEqual(["Antipulgas", "Pastilla"]);
    expect(vacunas).toBe(1);
  });
});

it("nombra lo elegido con sus veces", () => {
  expect(
    nombrarElegidos([
      vez("Pastilla", "medication", "2026-12-20"),
      vez("Pastilla", "medication", "2026-12-21"),
      vez("Antipulgas", "antiparasitic", "2026-12-02"),
    ]),
  ).toBe("Pastilla (2 veces) y Antipulgas");
});

describe("los avisos", () => {
  it("cuenta lo que cambió, lo que ya estaba y lo que falló", () => {
    expect(resumirVarios("done", { cambiados: 3, yaEstaban: 0, fallidos: 0 })).toBe("3 cuidados marcados como hechos.");
    expect(resumirVarios("skipped", { cambiados: 1, yaEstaban: 1, fallidos: 2 })).toBe(
      "1 cuidado omitido. 1 ya estaba marcado. No pudimos marcar 2. Siguen pendientes: inténtalo otra vez.",
    );
  });
  it("dice cómo quedó al deshacer", () => {
    expect(resumirDeshacer({ reabiertos: 1, fallidos: 0 })).toBe("1 cuidado volvió a quedar pendiente.");
    expect(resumirDeshacer({ reabiertos: 2, fallidos: 1 })).toBe(
      "2 cuidados volvieron a quedar pendientes. No pudimos deshacer 1. Ábrelo desde Hoy para revisarlo.",
    );
    expect(resumirDeshacer({ reabiertos: 0, fallidos: 0 })).toBe("No había nada por deshacer.");
  });
});

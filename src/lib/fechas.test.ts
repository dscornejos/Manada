import { afterEach, describe, expect, it, vi } from "vitest";
import { formatFecha, hoyEn, sumarDias, sumarPeriodo } from "./fechas";

afterEach(() => vi.unstubAllEnvs());

describe.each(["America/Lima", "Pacific/Kiritimati", "Pacific/Pago_Pago"])(
  "con el equipo en %s",
  (zona) => {
    it("formatea sin mover el día", () => {
      vi.stubEnv("TZ", zona);
      expect(formatFecha("2026-12-22")).toBe("22 de diciembre de 2026");
      expect(formatFecha("2026-01-01", { day: "numeric", month: "long" })).toBe("1 de enero");
    });

    it("suma días sin mover el día", () => {
      vi.stubEnv("TZ", zona);
      expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    });
  },
);

describe("sumarDias", () => {
  it("resta y respeta años bisiestos", () => {
    expect(sumarDias("2028-03-01", -1)).toBe("2028-02-29");
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
  });

  it.each(["2026-02-30", "2026-13-01", "22/12/2026", "2026-12-22T00:00:00Z", ""])(
    "rechaza %j",
    (fecha) => expect(() => sumarDias(fecha, 1)).toThrow(RangeError),
  );

  it("rechaza fracciones de día", () => {
    expect(() => sumarDias("2026-12-22", 1.5)).toThrow(RangeError);
  });
});

describe("hoyEn", () => {
  const ahora = new Date("2026-12-23T03:30:00Z");

  it("usa la zona horaria pedida", () => {
    expect(hoyEn("America/Lima", ahora)).toBe("2026-12-22");
    expect(hoyEn("Europe/Madrid", ahora)).toBe("2026-12-23");
  });
});

describe("sumarPeriodo", () => {
  it.each([
    ["2026-12-22", 1, "year", "2027-12-22"],
    ["2026-11-15", 3, "month", "2027-02-15"],
    ["2026-01-31", 1, "month", "2026-02-28"],
    ["2028-02-29", 1, "year", "2029-02-28"],
    ["2026-12-31", 2, "month", "2027-02-28"],
    ["2026-12-22", 2, "week", "2027-01-05"],
    ["2026-12-31", 1, "day", "2027-01-01"],
  ] as const)("%s más %i %s es %s", (fecha, cantidad, unidad, esperada) => {
    expect(sumarPeriodo(fecha, cantidad, unidad)).toBe(esperada);
  });
});

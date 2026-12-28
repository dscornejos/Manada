import { expect, it } from "vitest";
import { diaValido, mesValido, porFechaYHora, semanaDe, semanasDelMes, sumarMeses, tocaA } from "./mes";

it("suma meses cruzando el año", () => {
  expect(sumarMeses("2026-12", 1)).toBe("2027-01");
  expect(sumarMeses("2026-01", -1)).toBe("2025-12");
  expect(sumarMeses("2026-06", 0)).toBe("2026-06");
});

it("ignora un mes que no existe", () => {
  expect(mesValido("2026-02", "2026-12-22")).toBe("2026-02");
  for (const malo of ["2026-13", "1999-01", "hola", undefined, ["2026-01", "2026-02"]]) {
    expect(mesValido(malo, "2026-12-22")).toBe("2026-12");
  }
});

it("arma semanas de lunes a domingo", () => {
  const diciembre = semanasDelMes("2026-12");
  expect(diciembre).toHaveLength(5);
  expect(diciembre[0][0]).toBe("2026-11-30");
  expect(diciembre.at(-1)!.at(-1)).toBe("2027-01-03");
  // Febrero de 2027 empieza en lunes y dura justo cuatro semanas.
  expect(semanasDelMes("2027-02")).toHaveLength(4);
  // Noviembre de 2026 empieza en domingo.
  expect(semanasDelMes("2026-11")).toHaveLength(6);
});

it("ordena por hora y deja al final lo que no tiene", () => {
  const filas = [
    { due_on: "2026-12-22", due_time: null },
    { due_on: "2026-12-22", due_time: "20:00:00" },
    { due_on: "2026-12-21", due_time: null },
    { due_on: "2026-12-22", due_time: "08:00:00" },
  ];
  expect(filas.sort(porFechaYHora).map((f) => f.due_time)).toEqual([null, "08:00:00", "20:00:00", null]);
});

it("filtra por persona", () => {
  const pendiente = { status: "pending", assigned_to: "ana", done_by: null };
  const hecho = { status: "done", assigned_to: "ana", done_by: "rosa" };
  expect([tocaA(pendiente, "ana"), tocaA(pendiente, "rosa")]).toEqual([true, false]);
  expect([tocaA(hecho, "ana"), tocaA(hecho, "rosa")]).toEqual([false, true]);
  expect(tocaA({ ...pendiente, assigned_to: null }, "nadie")).toBe(true);
  expect(tocaA({ ...hecho, assigned_to: null }, "nadie")).toBe(false);
});

it("diaValido acepta solo días que existen, entre 2000 y 2100", () => {
  expect(diaValido("2026-12-28")).toBe("2026-12-28");
  for (const malo of [undefined, "", "hoy", "2026-02-30", "2026-12", "1999-12-31", "2101-01-01", ["2026-12-28"]]) {
    expect(diaValido(malo)).toBeNull();
  }
});

it("la semana de un día va de lunes a domingo, aunque cruce el año", () => {
  const semana = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];
  expect(semanaDe("2026-12-28")).toEqual(semana);
  expect(semanaDe("2027-01-03")).toEqual(semana);
});

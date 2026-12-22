import { expect, it } from "vitest";
import { erroresPorCampo, leerPlan } from "./esquema";

function formulario(cambios: Record<string, string | string[]> = {}) {
  const datos = new FormData();
  const base = {
    kind: "medication",
    title: " Pastilla ",
    note: "",
    starts_on: "2026-12-22",
    repite: "si",
    repeat_every: "1",
    repeat_unit: "day",
    repeat_from: "scheduled",
    ends_on: "",
    assigned_to: "",
    ...cambios,
  };
  for (const [clave, valor] of Object.entries(base)) {
    for (const uno of [valor].flat()) datos.append(clave, uno);
  }
  return datos;
}

const errores = (cambios: Record<string, string | string[]>) => {
  const resultado = leerPlan(formulario(cambios));
  return resultado.success ? {} : erroresPorCampo(resultado.error);
};

it("deja los datos listos para la base", () => {
  const plan = leerPlan(
    formulario({ times: ["20:00", "", "08:00", "20:00:00"], remind_days_before: ["7", "0", "7"] }),
  );
  expect(plan.data).toEqual({
    kind: "medication",
    title: "Pastilla",
    note: null,
    starts_on: "2026-12-22",
    times: ["08:00", "20:00"],
    repeat_every: 1,
    repeat_unit: "day",
    repeat_from: "scheduled",
    ends_on: null,
    remind_days_before: [0, 7],
    assigned_to: null,
  });
});

it("una sola vez borra la repetición, aunque venga escrita", () => {
  const plan = leerPlan(
    formulario({ repite: "no", repeat_every: "abc", repeat_from: "completed", ends_on: "2020-01-01" }),
  );
  expect(plan.data).toMatchObject({
    repeat_every: null,
    repeat_unit: null,
    repeat_from: "scheduled",
    ends_on: null,
  });
});

it("señala el campo con el error", () => {
  expect(errores({ title: "  " })).toHaveProperty("title");
  expect(errores({ kind: "" })).toHaveProperty("kind");
  expect(errores({ starts_on: "" })).toEqual({ starts_on: "Elige la fecha." });
  expect(errores({ starts_on: "2026-02-30" })).toHaveProperty("starts_on");
  expect(errores({ starts_on: "0001-01-01" })).toHaveProperty("starts_on");
  expect(errores({ ends_on: "2026-12-21" })).toHaveProperty("ends_on");
  for (const cada of ["", "0", "1.5", "366", "x"]) {
    expect(errores({ repeat_every: cada })).toHaveProperty("repeat_every");
  }
  expect(errores({ times: ["25:00"] })).toHaveProperty("times");
  expect(errores({ repeat_from: "completed", times: ["08:00", "09:00"] })).toHaveProperty("times");
  expect(errores({ assigned_to: "yo" })).toHaveProperty("assigned_to");
});

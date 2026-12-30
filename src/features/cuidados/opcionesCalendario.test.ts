import { expect, it } from "vitest";
import type { CuidadoParaCalendario } from "./calendarioDatos";
import type { Plan } from "./datos";
import { vecesDelPlan } from "./ics";
import { opcionesDeCalendario } from "./opcionesCalendario";

const hoy = "2026-12-30";
const ctx = {
  yo: "yo",
  hoy,
  nombres: new Map([["ana", "Ana"]]),
  mascotas: [
    { id: "t", nombre: "Toby" },
    { id: "m", nombre: "Misha" },
  ],
};
function cuidado(id: string, cambios: Partial<Plan> = {}, pendiente?: string): CuidadoParaCalendario {
  const plan = {
    id,
    pet_id: "t",
    title: id,
    starts_on: hoy,
    ends_on: null,
    times: [],
    repeat_every: 1,
    repeat_unit: "day",
    repeat_from: "scheduled",
    remind_days_before: [0],
    assigned_to: null,
    ...cambios,
  } as unknown as Plan;
  const eventos = pendiente ? [{ due_on: pendiente, due_time: null, status: "pending" }] : [];
  return { plan, veces: vecesDelPlan(plan, eventos, { mascota: "Toby", hoy, horaDeAviso: "08:00" }) };
}
const opciones = (lista: CuidadoParaCalendario[], uno?: string) =>
  opcionesDeCalendario(lista, ctx, "08:00", uno).flatMap((g) =>
    g.opciones.map((o) => [o.id, o.elegido, o.detalle.replaceAll("\u00a0", " ")]),
  );

it("elige lo mío y lo de nadie, y explica lo que no se puede agregar", () => {
  expect(
    opciones([
      cuidado("libre"),
      cuidado("mío", { assigned_to: "yo", remind_days_before: [] }),
      cuidado("de Ana", { assigned_to: "ana", times: ["20:00:00"] }),
      cuidado("baño", { repeat_from: "completed" }, "2026-12-31"),
      cuidado("atrasado", { repeat_from: "completed" }),
    ]),
  ).toEqual([
    ["libre", true, "Cada día a las 8:00 a. m."],
    ["mío", true, "Cada día a las 8:00 a. m. No sonará: tiene los avisos apagados."],
    ["de Ana", false, "Cada día a las 8:00 p. m. Se encarga Ana."],
    ["baño", true, "Mañana a las 8:00 a. m. Solo la próxima vez, porque se cuenta desde que se hace."],
    ["atrasado", false, "No tiene una fecha próxima. Si está atrasado, márcalo primero."],
  ]);
});

it("desde un cuidado viene elegido solo ese, aunque sea de otra persona", () => {
  expect(opciones([cuidado("a"), cuidado("b", { assigned_to: "ana" })], "b").map((o) => o[1])).toEqual([false, true]);
});

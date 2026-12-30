import { describe, expect, it } from "vitest";
import { crearCalendario, reglaDeRepeticion, vecesDelPlan, type PlanParaCalendario } from "./ics";

const plan: PlanParaCalendario = {
  id: "p1",
  title: "Pastilla",
  starts_on: "2026-12-01",
  ends_on: null,
  times: ["08:00:00", "20:00:00"],
  repeat_every: 1,
  repeat_unit: "day",
  repeat_from: "scheduled",
  remind_days_before: [0],
};
const lugar = { mascota: "Toby", hoy: "2026-12-30", horaDeAviso: "09:00" };
const ahora = new Date("2026-12-30T17:00:00Z");
const lineas = (texto: string) => texto.replaceAll("\r\n ", "").split("\r\n");
const crear = (cambios: Partial<PlanParaCalendario> = {}, zona = "America/Lima") =>
  lineas(
    crearCalendario(vecesDelPlan({ ...plan, ...cambios }, [], lugar), { zona, app: "https://manada.test", ahora }),
  );

describe("vecesDelPlan", () => {
  it("empieza hoy, con un evento por cada hora", () => {
    expect(vecesDelPlan(plan, [], lugar).map((v) => [v.uid, v.dia, v.hora, v.regla])).toEqual([
      ["p1-0800@manada", "2026-12-30", "08:00", "FREQ=DAILY;INTERVAL=1"],
      ["p1-2000@manada", "2026-12-30", "20:00", "FREQ=DAILY;INTERVAL=1"],
    ]);
  });

  it("no vuelve a pedir lo que ya se marcó", () => {
    const hecho = [{ due_on: "2026-12-30", due_time: "08:00:00", status: "done" }];
    expect(vecesDelPlan(plan, hecho, lugar).map((v) => v.dia)).toEqual(["2026-12-31", "2026-12-30"]);
    const sinHora = [{ due_on: "2026-12-30", due_time: null, status: "skipped" }];
    expect(vecesDelPlan({ ...plan, times: [] }, sinHora, lugar)[0].dia).toBe("2026-12-31");
  });

  it("respeta el paso desde el inicio y la última fecha", () => {
    const cada3 = { ...plan, times: [], repeat_every: 3 };
    expect(vecesDelPlan(cada3, [], lugar)[0].dia).toBe("2026-12-31");
    expect(vecesDelPlan({ ...cada3, ends_on: "2026-12-30" }, [], lugar)).toEqual([]);
  });

  it("sin hora fija usa la hora de los avisos", () => {
    expect(vecesDelPlan({ ...plan, times: [] }, [], lugar)[0]).toMatchObject({ uid: "p1-dia@manada", hora: "09:00" });
  });

  it("si se cuenta desde que se hace, lleva solo la fecha pendiente", () => {
    const bano = { ...plan, times: [], repeat_from: "completed" as const };
    const pendiente = [{ due_on: "2027-01-04", due_time: null, status: "pending" }];
    expect(vecesDelPlan(bano, pendiente, lugar)).toMatchObject([{ dia: "2027-01-04", regla: null }]);
    expect(vecesDelPlan(bano, [{ ...pendiente[0], due_on: "2026-12-20" }], lugar)).toEqual([]);
  });

  it("los avisos de días antes suenan a la hora elegida", () => {
    // A las 9:00 del día anterior: 23 horas antes de las 8:00.
    expect(vecesDelPlan({ ...plan, remind_days_before: [1, 0] }, [], lugar)[0].avisos).toEqual([0, 23 * 60]);
  });
});

describe("reglaDeRepeticion", () => {
  it.each([
    [2, "week", "2026-12-31", "FREQ=WEEKLY;INTERVAL=2"],
    [3, "month", "2026-12-15", "FREQ=MONTHLY;INTERVAL=3"],
    [1, "month", "2026-12-31", "FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29,30,31;BYSETPOS=-1"],
    [1, "month", "2026-12-29", "FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29;BYSETPOS=-1"],
    [1, "year", "2026-12-31", "FREQ=YEARLY;INTERVAL=1"],
    [1, "year", "2024-02-29", "FREQ=YEARLY;INTERVAL=1;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1"],
  ] as const)("cada %i %s desde %s", (cada, unidad, inicio, regla) => {
    expect(reglaDeRepeticion(cada, unidad, inicio)).toBe(regla);
  });
});

describe("crearCalendario", () => {
  it("arma un evento con su alarma, su enlace y la zona", () => {
    const texto = crear({ times: ["23:50"], ends_on: "2027-01-05", remind_days_before: [0, 7] });
    expect(texto).toEqual(
      expect.arrayContaining([
        "BEGIN:VTIMEZONE",
        "TZOFFSETTO:-0500",
        "DTSTART;TZID=America/Lima:20261230T235000",
        "DTEND;TZID=America/Lima:20261231T000500",
        "RRULE:FREQ=DAILY;INTERVAL=1;UNTIL=20270106T045959Z",
        "SUMMARY:Pastilla · Toby",
        "URL:https://manada.test/cuidados/p1/toca",
        "TRIGGER:PT0M",
        `TRIGGER:-PT${7 * 1440 + 14 * 60 + 50}M`,
      ]),
    );
    expect(texto.filter((l) => l === "BEGIN:STANDARD")).toHaveLength(1);
  });

  it("sin avisos no lleva alarma", () => {
    expect(crear({ remind_days_before: [] })).not.toContain("BEGIN:VALARM");
  });

  it("nadie puede meter líneas con el título, y ninguna pasa de 75 bytes", () => {
    const title = `Dieta; pollo, arroz\\pavo\r\nBEGIN:VEVENT ${"ñandú 🐕 ".repeat(12)}`;
    const crudo = crearCalendario(vecesDelPlan({ ...plan, title }, [], lugar), {
      zona: "America/Lima",
      app: "https://manada.test",
      ahora,
    });
    expect(crudo.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(2);
    expect(lineas(crudo).find((l) => l.startsWith("SUMMARY"))).toContain("Dieta\\; pollo\\, arroz\\\\pavo BEGIN:VEVENT");
    for (const linea of crudo.split("\r\n")) expect(new TextEncoder().encode(linea).length).toBeLessThanOrEqual(75);
  });

  it("anota los cambios de hora de la zona", () => {
    const texto = crear({}, "America/New_York").join("\n");
    expect(texto).toContain(
      "BEGIN:DAYLIGHT\nDTSTART:20270314T020000\nTZOFFSETFROM:-0500\nTZOFFSETTO:-0400\nEND:DAYLIGHT",
    );
    expect(texto).toContain(
      "BEGIN:STANDARD\nDTSTART:20271107T020000\nTZOFFSETFROM:-0400\nTZOFFSETTO:-0500\nEND:STANDARD",
    );
  });
});

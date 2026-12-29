import { describe, expect, it } from "vitest";
import {
  aLas,
  cuando,
  describirAvisos,
  describirRegla,
  detalleConFecha,
  detalleEvento,
  diaYHora,
  formatHora,
  mensajeDeEvento,
} from "./textos";

/** Los espacios de "8:00 a. m." no se cortan; aquí se comparan como normales. */
const plano = (texto: string) => texto.replaceAll("\u00a0", " ");

describe("horas", () => {
  it.each([
    ["00:05:00", "12:05 a. m."],
    ["08:00", "8:00 a. m."],
    ["12:00", "12:00 p. m."],
    ["20:30:00", "8:30 p. m."],
  ])("%s", (hora, esperado) => expect(plano(formatHora(hora))).toBe(esperado));

  it("concuerda con la una", () => {
    expect(plano(aLas("13:00"))).toBe("a la 1:00 p. m.");
    expect(plano(aLas("11:00"))).toBe("a las 11:00 a. m.");
  });

  it("usa el día de la persona, no el de UTC", () => {
    expect(diaYHora("2026-12-23T03:30:00Z", "America/Lima")).toEqual({
      dia: "2026-12-22",
      hora: "22:30",
    });
    expect(diaYHora("2026-12-22T05:00:00Z", "America/Lima").hora).toBe("00:00");
  });
});

it("dice cuándo", () => {
  expect(cuando("2026-12-31", "2026-12-31")).toBe("hoy");
  expect(cuando("2027-01-01", "2026-12-31")).toBe("mañana");
  expect(cuando("2026-12-30", "2026-12-31")).toBe("ayer");
  expect(cuando("2026-12-24", "2026-12-31")).toBe("el jueves 24 de diciembre");
  expect(cuando("2027-01-05", "2026-12-31")).toBe("el martes 5 de enero de 2027");
});

it("describe la repetición", () => {
  const base = { repeat_every: null, repeat_unit: null, repeat_from: "scheduled", times: [] } as const;
  expect(describirRegla({ ...base, times: [] })).toBe("Una sola vez");
  expect(
    plano(describirRegla({ ...base, repeat_every: 1, repeat_unit: "day", times: ["08:00:00", "20:00:00"] })),
  ).toBe("Cada día a las 8:00 a. m. y a las 8:00 p. m.");
  expect(
    describirRegla({ ...base, repeat_every: 3, repeat_unit: "month", repeat_from: "completed", times: [] }),
  ).toBe("Cada 3 meses, contando desde que se hace");
});

it("describe los avisos", () => {
  expect(describirAvisos([])).toBe("Sin avisos");
  expect(describirAvisos([7, 0, 1])).toBe("El mismo día, 1 día antes y 7 días antes");
});

describe("detalleEvento", () => {
  const ctx = {
    yo: "ana",
    nombres: new Map([["ana", "Ana"], ["rosa", "Rosa"]]),
    hoy: "2026-12-22",
    timezone: "America/Lima",
  };
  const pendiente = {
    due_on: "2026-12-22",
    due_time: null,
    assigned_to: null,
    status: "pending",
    done_by: null,
    done_at: null,
  } as const;
  const hecho = { ...pendiente, status: "done", done_at: "2026-12-22T12:05:00Z" } as const;

  it.each([
    [pendiente, "Todavía nadie"],
    [{ ...pendiente, due_time: "18:00:00" }, "Todavía nadie. Toca a las 6:00 p. m."],
    [{ ...pendiente, due_on: "2026-12-23" }, "Sin responsable"],
    [
      { ...pendiente, due_on: "2026-12-23", due_time: "18:00:00" },
      "Sin responsable. Toca a las 6:00 p. m.",
    ],
    [{ ...pendiente, assigned_to: "ana" }, "Te toca a ti"],
    [{ ...pendiente, assigned_to: "rosa", due_time: "13:00:00" }, "Le toca a Rosa a la 1:00 p. m."],
    [{ ...hecho, done_by: "rosa" }, "Lo hizo Rosa a las 7:05 a. m."],
    [{ ...hecho, done_by: "ana" }, "Lo hiciste tú a las 7:05 a. m."],
    [{ ...hecho, done_by: "otra" }, "Lo hizo Exmiembro a las 7:05 a. m."],
    [{ ...hecho, done_by: null }, "Lo hizo Exmiembro a las 7:05 a. m."],
    [
      { ...hecho, status: "skipped" as const, done_by: "rosa", done_at: "2026-12-22T03:00:00Z" },
      "Lo omitió Rosa ayer a las 10:00 p. m.",
    ],
  ])("caso %#", (evento, esperado) => expect(plano(detalleEvento(evento, ctx))).toBe(esperado));

  it("dice el día en listas de varios días", () => {
    expect(detalleConFecha({ ...pendiente, due_on: "2026-12-21" }, ctx)).toBe(
      "Tocaba ayer. Sin responsable",
    );
    expect(
      plano(
        detalleConFecha(
          { ...pendiente, due_on: "2026-12-23", due_time: "08:00:00", assigned_to: "rosa" },
          ctx,
        ),
      ),
    ).toBe("Mañana a las 8:00 a. m. Le toca a Rosa");
  });
});

describe("mensajeDeEvento", () => {
  const ctx = { yo: "u1", nombres: new Map([["u2", "Mateo"]]), hoy: "2026-12-28", timezone: "America/Lima" };
  const evento = {
    due_on: "2026-12-28",
    due_time: null as string | null,
    assigned_to: null as string | null,
    status: "pending" as const,
    done_by: null,
    done_at: null,
    plan: { title: "Pastilla" },
  };

  it("se entiende en el grupo sin abrir el enlace", () => {
    expect(mensajeDeEvento(evento, "Misha", ctx)).toBe(
      "Toca hoy: Pastilla de Misha. ¿Quién se encarga? Márcalo aquí:",
    );
    expect(
      mensajeDeEvento({ ...evento, due_on: "2026-12-27", due_time: "20:00:00", assigned_to: "u2" }, "Misha", ctx)
        .replaceAll("\u00a0", " "),
    ).toBe("Tocaba ayer a las 8:00 p. m.: Pastilla de Misha. Se encarga Mateo. Márcalo aquí:");
  });
});

import { describe, expect, it } from "vitest";
import { enlaceWhatsApp, mensajeDePendientes, pendientesPorMascota, tituloDePendientes } from "./pendientes";

const HOY = "2026-12-30";
const nombres = new Map([["r", "Rosa"], ["m", "Mateo"]]);
const ctx = {
  hoy: HOY,
  nombres,
  mascotas: [{ id: "toby", nombre: "Toby" }, { id: "misha", nombre: "Mi*sha" }, { id: "luna", nombre: "Luna" }],
};
let n = 0;
const vez = (title: string, cambios: object = {}) => ({
  id: String(n++),
  pet_id: "toby",
  plan_id: title,
  due_on: HOY,
  due_time: null as string | null,
  assigned_to: null as string | null,
  status: "pending",
  plan: { title },
  ...cambios,
});
// Los espacios que no se cortan estorban al comparar.
const plano = (texto: string) => texto.replaceAll("\u00a0", " ");

describe("pendientesPorMascota", () => {
  it("separa lo atrasado de lo de hoy y dice quién se encarga", () => {
    const [toby, ...otras] = pendientesPorMascota(
      {
        atrasados: [vez("Baño", { due_on: "2026-12-29", due_time: "09:00:00", assigned_to: "r" })],
        delDia: [vez("Paseo", { due_time: "18:00:00" }), vez("Pastilla", { due_time: "08:00:00", assigned_to: "m" })],
      },
      ctx,
    );
    expect(otras).toEqual([]);
    expect(plano(toby.texto)).toBe(
      [
        "*Toby*",
        "Atrasado:",
        "• Baño (ayer, 9:00 a. m.): Rosa",
        "Para hoy:",
        "• Pastilla (8:00 a. m.): Mateo",
        "• Paseo (6:00 p. m.): ¿quién se encarga?",
      ].join("\n"),
    );
  });

  it("junta las veces de un mismo cuidado, pero no las de distinta persona", () => {
    const [toby] = pendientesPorMascota(
      {
        atrasados: [
          vez("Pastilla", { due_on: "2026-12-28", assigned_to: "m" }),
          vez("Pastilla", { due_on: "2026-12-27", assigned_to: "m" }),
          vez("Pastilla", { due_on: "2026-12-29", assigned_to: "r" }),
        ],
        delDia: [vez("Comida", { due_time: "20:00" }), vez("Comida", { due_time: "08:00" })],
      },
      ctx,
    );
    expect(plano(toby.texto).split("\n").slice(2)).toEqual([
      "• Pastilla (2 veces, desde el domingo 27 de diciembre): Mateo",
      "• Pastilla (ayer): Rosa",
      "Para hoy:",
      "• Comida (8:00 a. m. y 8:00 p. m.): ¿quién se encarga?",
    ]);
  });

  it("deja fuera lo ya marcado y pide a alguien si quien lo hacía ya no está", () => {
    const lista = pendientesPorMascota(
      {
        atrasados: [],
        delDia: [
          vez("Paseo", { status: "done" }),
          vez("Baño", { status: "skipped" }),
          vez("Arena", { pet_id: "misha", assigned_to: "se-fue" }),
        ],
      },
      ctx,
    );
    expect(lista.map((m) => m.texto)).toEqual(["*Misha*\nPara hoy:\n• Arena: ¿quién se encarga?"]);
  });
});

it("el título dice si solo se manda lo de una persona", () => {
  expect(tituloDePendientes(HOY, "todas", nombres)).toBe("Pendientes de hoy, miércoles 30 de diciembre");
  expect(tituloDePendientes(HOY, "nadie", nombres)).toBe("Pendientes sin responsable, miércoles 30 de diciembre");
  expect(tituloDePendientes(HOY, "m", nombres)).toBe("Pendientes de Mateo, miércoles 30 de diciembre");
});

it("el enlace lleva el mensaje completo, aunque tenga &, # o saltos de línea", () => {
  const mensaje = mensajeDePendientes("Hoy", [{ id: "1", nombre: "Toby", texto: "*Toby*\n• Baño & corte #2" }], "https://manada.test/hoy");
  expect(mensaje).toBe("*Hoy*\n\n*Toby*\n• Baño & corte #2\n\nMárcalo aquí cuando lo hagas: https://manada.test/hoy");
  const url = new URL(enlaceWhatsApp(mensaje));
  expect(url.origin + url.pathname).toBe("https://wa.me/");
  expect(url.searchParams.get("text")).toBe(mensaje);
});

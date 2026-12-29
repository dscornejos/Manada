import { describe, expect, it } from "vitest";
import { armarGuia, type Situacion } from "./primerosPasos";

const HOY = "2026-12-29";
const NUEVA: Situacion = {
  petId: "p1",
  creada: HOY,
  tieneCuidados: false,
  yaMarco: false,
  yaInvito: false,
  toca: null,
};
const bano = (fecha: string) => ({ id: "e1", titulo: "Baño", fecha });
const guia = (cambios: Partial<Situacion>) => armarGuia({ ...NUEVA, ...cambios }, HOY);

describe("armarGuia", () => {
  it("empieza por elegir los cuidados", () => {
    expect(guia({})).toMatchObject({ hechos: 0, siguiente: "cuidados" });
  });

  it.each([HOY, "2026-12-20"])("con algo que toca el %s, sigue marcarlo", (fecha) => {
    const g = guia({ tieneCuidados: true, toca: bano(fecha) })!;
    expect(g).toMatchObject({ hechos: 1, siguiente: "marcar" });
    expect(g.pasos[1].ir?.href).toBe("/cuidados/evento/e1");
  });

  it("si el primero toca otro día, dice cuándo y pasa a invitar", () => {
    const g = guia({ tieneCuidados: true, toca: bano("2026-12-30") })!;
    expect(g.siguiente).toBe("invitar");
    expect(g.pasos[1].ir).toBeUndefined();
    expect(g.pasos[1].detalle).toContain("Baño toca mañana.");
  });

  it("espera sin botón cuando solo falta que llegue el día", () => {
    expect(guia({ tieneCuidados: true, yaInvito: true, toca: bano("2027-01-15") })).toMatchObject({
      hechos: 2,
      siguiente: null,
    });
  });

  it("termina al completar los tres", () => {
    expect(guia({ tieneCuidados: true, yaMarco: true, yaInvito: true })).toBeNull();
  });

  it("a quien ya marca le recuerda invitar solo las primeras dos semanas", () => {
    const marcando = { tieneCuidados: true, yaMarco: true };
    expect(guia({ ...marcando, creada: "2026-12-15" })).toMatchObject({ siguiente: "invitar" });
    expect(guia({ ...marcando, creada: "2026-12-14" })).toBeNull();
  });

  it("sigue para una mascota antigua si nadie ha marcado nada", () => {
    expect(guia({ tieneCuidados: true, creada: "2026-01-01", toca: bano(HOY) })).toMatchObject({
      siguiente: "marcar",
    });
  });
});

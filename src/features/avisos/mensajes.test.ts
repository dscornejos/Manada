import { describe, expect, it } from "vitest";
import { avisoPush, correoDe, type Aviso } from "./mensajes";

const APP = "https://manada.example";
// 10 de marzo de 2027, 08:00 en Lima.
const AHORA = new Date("2027-03-10T13:00:00Z");
const plano = (texto: string) => texto.replaceAll("\u00a0", " ");

const aviso = (cambios: Partial<Aviso> = {}): Aviso => ({
  id: "d1",
  canal: "push",
  persona: "u1",
  correo: "ana@example.com",
  zona: "America/Lima",
  mascota: "Luna",
  evento: "e1",
  titulo: "Antipulgas",
  dia: "2027-03-10",
  hora: null,
  ...cambios,
});

describe("avisoPush", () => {
  it("dice qué mascota y qué toca, y abre ese cuidado", () => {
    expect(avisoPush(aviso(), AHORA)).toEqual({
      title: "Luna",
      body: "Toca hoy: Antipulgas",
      url: "/cuidados/evento/e1",
      tag: "cuidado-e1",
      marcar: "e1",
    });
  });

  it("solo se puede marcar desde el aviso lo que ya toca", () => {
    expect(avisoPush(aviso({ dia: "2027-03-09" }), AHORA).marcar).toBe("e1");
    expect(avisoPush(aviso({ dia: "2027-03-11" }), AHORA)).not.toHaveProperty("marcar");
  });

  it.each([
    [{ hora: "20:00:00" }, "Toca hoy a las 8:00 p. m.: Antipulgas"],
    [{ dia: "2027-03-11", hora: "13:00:00" }, "Toca mañana a la 1:00 p. m.: Antipulgas"],
    [{ dia: "2027-03-17" }, "Toca el miércoles 17 de marzo: Antipulgas"],
    [{ dia: "2027-03-09" }, "Tocaba ayer: Antipulgas"],
    // En Auckland ya es el día siguiente.
    [{ zona: "Pacific/Auckland" }, "Tocaba ayer: Antipulgas"],
  ])("con %o dice %s", (cambios, esperado) => {
    expect(plano(avisoPush(aviso(cambios), AHORA).body)).toBe(esperado);
  });
});

describe("correoDe", () => {
  it("un cuidado: lo nombra en el asunto y enlaza a marcarlo", () => {
    const correo = correoDe([aviso()], APP, AHORA);
    expect(correo.to).toBe("ana@example.com");
    expect(correo.subject).toBe("Luna: Antipulgas");
    expect(correo.text).toContain("Luna. Toca hoy: Antipulgas\nhttps://manada.example/cuidados/evento/e1");
    expect(correo.html).toContain('href="https://manada.example/cuidados/evento/e1"');
    expect(correo.text).toContain("https://manada.example/ajustes/avisos");
  });

  it("varios cuidados van en un solo correo", () => {
    const correo = correoDe(
      [aviso(), aviso({ id: "d2", evento: "e2", mascota: "Toby", titulo: "Baño" })],
      APP,
      AHORA,
    );
    expect(correo.subject).toBe("Tienes 2 cuidados por hacer");
    expect(correo.text).toContain("Toby. Toca hoy: Baño\nhttps://manada.example/cuidados/evento/e2");
  });

  it("no deja pasar HTML ni saltos de línea en el asunto", () => {
    const correo = correoDe([aviso({ mascota: "<b>L</b>", titulo: 'A\r\nBcc: x@y.z "&' })], APP, AHORA);
    expect(correo.html).toContain("&lt;b&gt;L&lt;/b&gt;");
    expect(correo.html).not.toContain("<b>L");
    expect(correo.html).toContain("&quot;&amp;");
    expect(correo.subject).toBe('<b>L</b>: A Bcc: x@y.z "&');
  });

  it("el mismo grupo repetido lleva el mismo identificador", () => {
    const [a, b] = [aviso({ id: "d1" }), aviso({ id: "d2" })];
    expect(correoDe([a, b], APP, AHORA).messageId).toBe(correoDe([b, a], APP, AHORA).messageId);
    expect(correoDe([a], APP, AHORA).messageId).not.toBe(correoDe([b], APP, AHORA).messageId);
    expect(correoDe([a], APP, AHORA).messageId).toMatch(/^<[0-9a-f]+@manada\.example>$/);
  });
});

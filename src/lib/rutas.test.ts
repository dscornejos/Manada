import { describe, expect, it } from "vitest";
import { conNext, rutaSegura } from "./rutas";

describe("rutaSegura", () => {
  it.each(["/hoy", "/invitacion/abc-123_X", "/gastos?mes=2026-12", "/calendario#hoy", "/"])(
    "acepta %j",
    (ruta) => expect(rutaSegura(ruta)).toBe(ruta),
  );

  it.each([
    undefined,
    null,
    42,
    ["/hoy", "/gastos"],
    "",
    "hoy",
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/hoy\\..\\x",
    "https://evil.com",
    "HTTPS://evil.com",
    "javascript:alert(1)",
    " /hoy",
    "/\t/evil.com",
    "/\n/evil.com",
    "/%2F%2Fevil.com",
    "/%2fevil.com",
    "/%5Cevil.com",
    "/%5cevil.com",
    "/%252F%252Fevil.com",
    "/%09/evil.com",
    "%2F%2Fevil.com",
    "/..//evil.com",
    "/.//evil.com",
    "/%2e%2e//evil.com",
    "/%E0%A4%A",
    "/entrar",
    "/auth/callback?code=x",
    "/" + "a".repeat(600),
  ])("rechaza %j", (ruta) => expect(rutaSegura(ruta)).toBe("/hoy"));

  it("respeta otro destino por defecto", () => {
    expect(rutaSegura("//evil.com", "/")).toBe("/");
  });
});

describe("conNext", () => {
  it("solo añade el parámetro cuando hace falta", () => {
    expect(conNext("/entrar", "/hoy")).toBe("/entrar");
    expect(conNext("/entrar", "/invitacion/a b")).toBe("/entrar?next=%2Finvitacion%2Fa%20b");
  });
});

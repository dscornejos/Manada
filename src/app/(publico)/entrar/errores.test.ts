import { describe, expect, it } from "vitest";
import { mensajeDeError } from "./errores";

describe("mensajeDeError", () => {
  it("explica un código errado o vencido", () => {
    expect(mensajeDeError({ code: "otp_expired", status: 403 }, "codigo")).toMatch(/venció/);
  });

  it("reconoce el límite de intentos", () => {
    expect(mensajeDeError({ status: 429 }, "codigo")).toMatch(/Demasiados intentos/);
    expect(mensajeDeError({ code: "over_email_send_rate_limit" }, "correo")).toMatch(/Espera/);
  });

  it("tiene un mensaje por defecto para cada paso", () => {
    expect(mensajeDeError({}, "correo")).toMatch(/enviar el código/);
    expect(mensajeDeError({}, "codigo")).toMatch(/comprobar el código/);
  });
});

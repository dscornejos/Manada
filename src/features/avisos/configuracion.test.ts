import { describe, expect, it } from "vitest";
import { autorizado, leerConfiguracion } from "./configuracion";

const completa = {
  APP_URL: "https://manada.example/",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "publica",
  VAPID_PRIVATE_KEY: "privada",
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "465",
  SMTP_USER: "u",
  SMTP_PASS: "p",
  SMTP_FROM: "Manada <avisos@manada.example>",
};

describe("leerConfiguracion", () => {
  it("con todo, hay celular y correo", () => {
    expect(leerConfiguracion(completa)).toEqual({
      app: "https://manada.example",
      vapid: { subject: "https://manada.example", publicKey: "publica", privateKey: "privada" },
      smtp: { host: "smtp.example.com", port: 465, user: "u", pass: "p", from: "Manada <avisos@manada.example>" },
    });
  });

  it("cada canal es opcional", () => {
    expect(leerConfiguracion({ ...completa, VAPID_PRIVATE_KEY: "" })?.vapid).toBeNull();
    expect(leerConfiguracion({ ...completa, SMTP_HOST: undefined })?.smtp).toBeNull();
    expect(leerConfiguracion({ ...completa, SMTP_FROM: "" })?.smtp).toBeNull();
  });

  it("587 es el puerto de fábrica y el usuario puede faltar", () => {
    expect(leerConfiguracion({ ...completa, SMTP_PORT: "", SMTP_USER: "", SMTP_PASS: "" })?.smtp).toMatchObject({
      port: 587,
      user: "",
    });
  });

  it("los servicios de push piden un contacto https, también en local", () => {
    expect(leerConfiguracion({ ...completa, APP_URL: "http://localhost:3000" })).toMatchObject({
      app: "http://localhost:3000",
      vapid: { subject: "https://example.com" },
    });
  });

  it("sin la dirección de la app, o sin ningún canal, no se puede enviar", () => {
    expect(leerConfiguracion({ ...completa, APP_URL: "manada" })).toBeNull();
    expect(leerConfiguracion({ APP_URL: completa.APP_URL })).toBeNull();
  });
});

describe("autorizado", () => {
  const secreto = "x".repeat(32);
  it("acepta solo el secreto exacto", () => {
    expect(autorizado(`Bearer ${secreto}`, secreto)).toBe(true);
    expect(autorizado(`Bearer ${secreto}y`, secreto)).toBe(false);
    expect(autorizado(secreto, secreto)).toBe(false);
    expect(autorizado(null, secreto)).toBe(false);
  });
  it("sin secreto, o con uno corto, nadie entra", () => {
    expect(autorizado("Bearer ", "")).toBe(false);
    expect(autorizado("Bearer undefined", undefined)).toBe(false);
    expect(autorizado("Bearer corto", "corto")).toBe(false);
  });
});

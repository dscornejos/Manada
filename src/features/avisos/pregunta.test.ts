import { expect, it } from "vitest";
import { queOfrecer } from "./pregunta";

it("pregunta una sola vez y solo donde sirve", () => {
  expect(queOfrecer("inactivo", "default", false)).toBe("permiso");
  expect(queOfrecer("ios-sin-instalar", "default", false)).toBe("guia-iphone");
  expect(queOfrecer("inactivo", "default", true)).toBeNull();
  expect(queOfrecer("ios-sin-instalar", "default", true)).toBeNull();
});

it("no insiste si ya dio el permiso, lo negó o no hay avisos", () => {
  expect(queOfrecer("inactivo", "granted", false)).toBeNull();
  expect(queOfrecer("activo", "granted", false)).toBeNull();
  expect(queOfrecer("bloqueado", "denied", false)).toBeNull();
  expect(queOfrecer("no-soportado", "default", false)).toBeNull();
  expect(queOfrecer("sin-configurar", "default", false)).toBeNull();
});

import { expect, it } from "vitest";
import { leerContacto } from "./contacto";

it("lee el contacto y descarta lo vacío o mal escrito", () => {
  expect(
    leerContacto({ PRIVACIDAD_RESPONSABLE: " Ana, Lima, Perú ", PRIVACIDAD_CORREO: "ana@example.com" }),
  ).toEqual({ responsable: "Ana, Lima, Perú", correo: "ana@example.com" });
  expect(leerContacto({ PRIVACIDAD_RESPONSABLE: " ", PRIVACIDAD_CORREO: "ana" })).toEqual({
    responsable: null,
    correo: null,
  });
});

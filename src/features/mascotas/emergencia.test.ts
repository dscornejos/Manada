import { describe, expect, it } from "vitest";
import { contactos, enlaceLlamar, esquemaEmergencia } from "./emergencia";
import { erroresPorCampo } from "./modelo";

const VACIA = { vet_name: "", vet_phone: "", clinic_name: "", clinic_phone: "", clinic_address: "" };
const errores = (datos: Partial<typeof VACIA>) => {
  const resultado = esquemaEmergencia.safeParse({ ...VACIA, ...datos });
  return resultado.success ? [] : Object.keys(erroresPorCampo(resultado.error));
};

describe("esquemaEmergencia", () => {
  it("deja en null lo vacío, para poder borrar un contacto", () => {
    expect(esquemaEmergencia.parse(VACIA)).toEqual({
      vet_name: null,
      vet_phone: null,
      clinic_name: null,
      clinic_phone: null,
      clinic_address: null,
    });
  });

  it.each(["987 654 321", "+51 987-654-321", "(01) 555-0100", "105 105"])("acepta %j", (vet_phone) => {
    expect(errores({ vet_phone })).toEqual([]);
  });

  it.each(["123", "llamar a Ana", "987654321 / 012345678", "987654321 012345678", "------"])(
    "rechaza %j",
    (vet_phone) => {
      expect(errores({ vet_phone })).toEqual(["vet_phone"]);
    },
  );

  it("un nombre o una dirección sin teléfono no sirve para llamar", () => {
    expect(errores({ vet_name: "Dra. Rojas" })).toEqual(["vet_phone"]);
    expect(errores({ clinic_address: "Av. Uno 123" })).toEqual(["clinic_phone"]);
  });
});

it("el enlace lleva solo el número", () => {
  expect(enlaceLlamar("+51 (1) 555-0100")).toBe("tel:+5115550100");
});

it("solo aparecen los contactos con teléfono, primero el veterinario", () => {
  const nada = esquemaEmergencia.parse(VACIA);
  expect(contactos(nada)).toEqual([]);
  expect(
    contactos({ ...nada, vet_phone: "987654321", clinic_phone: "5550100" }).map((c) => c.titulo),
  ).toEqual(["Veterinario", "Clínica de 24 horas"]);
  expect(contactos({ ...nada, clinic_phone: "5550100" })).toHaveLength(1);
});

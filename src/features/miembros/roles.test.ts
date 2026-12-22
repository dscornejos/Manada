import { describe, expect, it } from "vitest";
import {
  esCodigoDeInvitacion,
  esRutaDeArchivo,
  esquemaRol,
  esquemaRolInvitable,
  mensajeDePersonas,
  nombreVisible,
  ordenarPersonas,
} from "./roles";

describe("roles", () => {
  it("un link ofrece cuidador o solo lectura, nunca dueño", () => {
    expect(esquemaRolInvitable.safeParse("caregiver").success).toBe(true);
    expect(esquemaRolInvitable.safeParse("viewer").success).toBe(true);
    expect(esquemaRolInvitable.safeParse("owner").success).toBe(false);
  });

  it("un dueño puede ascender a otra persona, pero no a un rol inventado", () => {
    expect(esquemaRol.safeParse("owner").success).toBe(true);
    expect(esquemaRol.safeParse("admin").success).toBe(false);
    expect(esquemaRol.safeParse(null).success).toBe(false);
  });
});

describe("mensajeDePersonas", () => {
  it("dice qué hacer cuando quedaría sin dueño", () => {
    expect(mensajeDePersonas({ message: "last_owner" }, "x")).toMatch(/haz dueño a otra persona/i);
  });

  it("dice qué hacer cuando el link ya no sirve", () => {
    expect(mensajeDePersonas({ message: "invitation_invalid" }, "x")).toMatch(/pide uno nuevo/i);
  });

  it("explica la falta de permiso", () => {
    expect(mensajeDePersonas({ message: "not_allowed", code: "42501" }, "x")).toMatch(/solo un dueño/i);
  });

  it("no muestra errores internos", () => {
    expect(mensajeDePersonas({ message: "connection reset" }, "Inténtalo otra vez.")).toBe(
      "Inténtalo otra vez.",
    );
  });
});

describe("esCodigoDeInvitacion", () => {
  it("acepta solo la forma que genera la base", () => {
    expect(esCodigoDeInvitacion("0123456789abcdef".repeat(4))).toBe(true);
    expect(esCodigoDeInvitacion("0123456789abcdef".repeat(3))).toBe(false);
    expect(esCodigoDeInvitacion("../".repeat(20) + "abcd")).toBe(false);
  });
});

describe("esRutaDeArchivo", () => {
  const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
  it("acepta solo <pet_id>/<uuid>.<ext>", () => {
    expect(esRutaDeArchivo(`${id}/${id}.jpg`)).toBe(true);
    expect(esRutaDeArchivo(`${id}/../${id}/${id}.jpg`)).toBe(false);
    expect(esRutaDeArchivo(`${id}/%2e%2e/${id}/${id}.jpg`)).toBe(false);
    expect(esRutaDeArchivo(`${id}/${id}.svg`)).toBe(false);
  });
});

describe("personas", () => {
  it("quien no puso su nombre igual se distingue", () => {
    expect(nombreVisible("  ")).toBe("Sin nombre");
    expect(nombreVisible(undefined)).toBe("Sin nombre");
    expect(nombreVisible(" Ana ")).toBe("Ana");
  });

  it("ordena por rol y luego por nombre, sin importar tildes", () => {
    const personas = [
      { nombre: "Zoe", rol: "viewer" as const },
      { nombre: "Óscar", rol: "caregiver" as const },
      { nombre: "Pía", rol: "caregiver" as const },
      { nombre: "Rosa", rol: "owner" as const },
    ];
    expect(ordenarPersonas(personas).map((p) => p.nombre)).toEqual(["Rosa", "Óscar", "Pía", "Zoe"]);
  });
});

import { describe, expect, it } from "vitest";
import { horaDe, paseo } from "./ejemplo";

describe("la prueba de la portada", () => {
  it("usa el reloj de quien mira, con dos cifras", () => {
    expect(horaDe(new Date(2026, 11, 30, 7, 5))).toBe("07:05");
  });

  it("dice lo mismo que la pantalla Hoy", () => {
    expect(paseo(null)).toBe("Todavía nadie");
    expect(paseo("13:05")).toBe("Lo hiciste tú a la 1:05\u00a0p.\u00a0m.");
  });
});

import { describe, expect, it } from "vitest";
import { formatSoles } from "./moneda";

const conEspacioNormal = (texto: string) => texto.replace(/\u00a0/g, " ");

describe("formatSoles", () => {
  it.each([
    [1234.5, "S/ 1,234.50"],
    [0, "S/ 0.00"],
    [9.999, "S/ 10.00"],
    [1_000_000, "S/ 1,000,000.00"],
  ])("formatea %d", (monto, esperado) => {
    expect(conEspacioNormal(formatSoles(monto))).toBe(esperado);
  });
});

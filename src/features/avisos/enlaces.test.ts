import { expect, it } from "vitest";
import { abreOtraPantalla } from "./enlaces";

const AQUI = "https://manada.example/gastos?mes=2026-12";
const abre = (href: string, target = "") => abreOtraPantalla({ href, target }, AQUI);

it("distingue otra pantalla de lo que funciona sin internet", () => {
  expect(abre("https://manada.example/hoy")).toBe(true);
  expect(abre("https://manada.example/gastos?mes=2026-11")).toBe(true);
  expect(abre("https://manada.example/gastos#anotar")).toBe(true);
  expect(abre("https://manada.example/gastos?mes=2026-12#gastado")).toBe(false);
  expect(abre("tel:+5112345678")).toBe(false);
  expect(abre("https://wa.me/?text=hola")).toBe(false);
  expect(abre("https://manada.example/privacidad", "_blank")).toBe(false);
});

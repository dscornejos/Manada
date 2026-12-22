import { describe, expect, it } from "vitest";
import { leerSupabaseEnv } from "./env";

describe("leerSupabaseEnv", () => {
  it("acepta una configuración completa", () => {
    expect(
      leerSupabaseEnv({ url: "https://abc.supabase.co", publishableKey: "sb_publishable_x" }),
    ).toEqual({ url: "https://abc.supabase.co", publishableKey: "sb_publishable_x" });
  });

  it.each([
    { url: undefined, publishableKey: "x" },
    { url: "https://abc.supabase.co", publishableKey: "" },
    { url: "no es una url", publishableKey: "x" },
    { url: "javascript:alert(1)", publishableKey: "x" },
  ])("devuelve null con %o", (valores) => {
    expect(leerSupabaseEnv(valores)).toBeNull();
  });
});

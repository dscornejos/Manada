import { expect, it, vi } from "vitest";
import { firmarArchivos } from "./archivos";

function falso() {
  let vez = 0;
  const createSignedUrls = vi.fn(async (rutas: string[]) => ({
    data: rutas.map((path) => ({ path, signedUrl: `https://x/${path}?token=${++vez}`, error: null })),
    error: null,
  }));
  const supabase = { storage: { from: () => ({ createSignedUrls }) } };
  return { createSignedUrls, supabase: supabase as unknown as Parameters<typeof firmarArchivos>[0] };
}

const MEDIA_HORA = 30 * 60 * 1000;

it("repite la URL durante media hora y firma solo lo que falta", async () => {
  const { supabase, createSignedUrls } = falso();
  const primera = await firmarArchivos(supabase, "ana", ["a.jpg", null], 0);
  const segunda = await firmarArchivos(supabase, "ana", ["a.jpg", "b.jpg"], MEDIA_HORA - 1);
  expect(segunda.get("a.jpg")).toBe(primera.get("a.jpg"));
  expect(createSignedUrls).toHaveBeenLastCalledWith(["b.jpg"], 3600);

  const tercera = await firmarArchivos(supabase, "ana", ["a.jpg"], MEDIA_HORA);
  expect(tercera.get("a.jpg")).not.toBe(primera.get("a.jpg"));
});

it("no entrega a una persona la URL que firmó otra", async () => {
  const { supabase, createSignedUrls } = falso();
  await firmarArchivos(supabase, "beto", ["c.jpg"], 0);
  await firmarArchivos(supabase, "caro", ["c.jpg"], 0);
  expect(createSignedUrls).toHaveBeenCalledTimes(2);
});

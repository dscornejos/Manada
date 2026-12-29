import { expect, test } from "@playwright/test";

test("la portada muestra el ejemplo de Hoy", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Toby" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es-PE");
});

test("/hoy sin sesión lleva a /entrar", async ({ page }) => {
  await page.goto("/hoy");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fhoy$/);
  await expect(page.getByRole("heading", { name: "Entra a Manada" })).toBeVisible();
});

test("el proxy conserva la ruta pedida en next", async ({ page }) => {
  await page.goto("/gastos?mes=2026-12");
  const url = new URL(page.url());
  expect(url.pathname).toBe("/entrar");
  expect(url.searchParams.get("next")).toBe("/gastos?mes=2026-12");

  await page.goto("/sintomas/nuevo?mascota=1");
  expect(new URL(page.url()).searchParams.get("next")).toBe("/sintomas/nuevo?mascota=1");
});

test("el manifiesto es válido y sus íconos existen", async ({ request }) => {
  const respuesta = await request.get("/manifest.webmanifest");
  expect(respuesta.ok()).toBe(true);
  const manifiesto = await respuesta.json();
  expect(manifiesto).toMatchObject({ name: "Manada", display: "standalone", start_url: "/hoy" });
  expect(manifiesto.icons.map((icono: { sizes: string }) => icono.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
  for (const { src } of manifiesto.icons) {
    const icono = await request.get(src);
    expect(icono.headers()["content-type"]).toBe("image/png");
  }
});

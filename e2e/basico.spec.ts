import { expect, test } from "@playwright/test";

test("la portada deja probar un cuidado y lleva a entrar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es-PE");

  await expect(page.getByText("Todavía nadie")).toBeVisible();
  await page.getByRole("button", { name: "Marcar como hecho: Paseo de Toby" }).click();
  await expect(page.getByText(/^Lo hiciste tú a las? /)).toBeVisible();
  await page.getByRole("button", { name: "Hecho. Deshacer: Paseo de Toby" }).click();
  await expect(page.getByText("Todavía nadie")).toBeVisible();

  await page.getByRole("link", { name: "Entrar a Manada" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/entrar$/);
});

test("al compartir el enlace sale la vista previa", async ({ page, request }) => {
  for (const [ruta, titulo] of [
    ["/", "Manada: cuida a tus mascotas en familia"],
    ["/entrar", "Entrar | Manada"],
  ]) {
    await page.goto(ruta);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", titulo);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /\S/);
    const imagen = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(imagen).toMatch(/^https?:\/\//);
    const respuesta = await request.get(imagen!);
    expect(respuesta.headers()["content-type"]).toBe("image/png");
    // WhatsApp no muestra imágenes pesadas.
    expect((await respuesta.body()).length).toBeLessThan(300_000);
  }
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

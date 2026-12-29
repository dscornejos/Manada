import { expect, test, type Page } from "@playwright/test";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
);
const CORREOS = "http://127.0.0.1:54324/api/v1";

test.skip(!LOCAL, "Falta el Supabase local");

async function entrar(page: Page) {
  const correo = `${crypto.randomUUID()}@example.com`;
  await page.goto("/entrar?next=/mascotas/nueva");
  await page.getByLabel("Correo").fill(correo);
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await expect(page.getByLabel(/código/i)).toBeVisible();
  let codigo = "";
  await expect(async () => {
    const { messages } = await (await page.request.get(`${CORREOS}/search?query=to:${correo}`)).json();
    const mensaje = await page.request.get(`${CORREOS}/message/${messages[0].ID}`);
    codigo = /\b\d{6}\b/.exec((await mensaje.json()).Text)![0];
  }).toPass({ timeout: 10_000 });
  await page.getByLabel(/código/i).fill(codigo);
  await page.getByRole("button", { name: "Entrar con el código" }).click();
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Guardar y continuar" }).click();
  await expect(page).toHaveURL(/\/mascotas\/nueva$/);
}

const seccion = (page: Page, nombre: string) =>
  page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: nombre });

test("sin internet conserva lo abierto, y al volver a abrir lo explica", async ({ page, context }) => {
  await entrar(page);
  await page.goto("/hoy");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => caches.match("/sin-conexion.html").then(Boolean)))
    .toBe(true);

  await context.setOffline(true);
  await expect(page.getByText("Sin conexión. Puedes ver esta pantalla")).toBeVisible();
  await seccion(page, "Gastos").click();
  await expect(page.getByText("Para abrir esa pantalla necesitas internet")).toBeVisible();
  await expect(page).toHaveURL(/\/hoy$/);
  await expect(page.getByRole("heading", { level: 1, name: /Hoy/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();

  // Lo único guardado en el celular es esa pantalla, sin datos de nadie.
  const guardado = await page.evaluate(async () => {
    const nombres = await caches.keys();
    const pedidos = await Promise.all(nombres.map(async (n) => (await caches.open(n)).keys()));
    return pedidos.flat().map((p) => new URL(p.url).pathname);
  });
  expect(guardado).toEqual(["/sin-conexion.html"]);

  await context.setOffline(false);
  await expect(page.getByRole("heading", { level: 1, name: /Hoy/ })).toBeVisible();
});

test("lo recién visto se actualiza al cambiar algo y se olvida al cerrar sesión", async ({ page }) => {
  await entrar(page);
  // Hoy y Mascotas quedan vistas sin mascotas.
  await page.goto("/mascotas");
  await expect(page.getByRole("heading", { level: 1, name: "Mascotas" })).toBeVisible();
  await seccion(page, "Hoy").click();
  await expect(page.getByRole("heading", { level: 1, name: /Hoy/ })).toBeVisible();
  await page.getByRole("link", { name: "Agregar mascota" }).click();
  await page.getByLabel("Nombre", { exact: true }).fill("Canela");
  await page.getByLabel("Especie").selectOption("dog");
  await page.getByRole("button", { name: "Agregar mascota" }).click();
  await expect(page).toHaveURL(/\/plantillas/);

  await page.goBack();
  await seccion(page, "Hoy").click();
  await expect(page.getByRole("heading", { name: "Canela", exact: true })).toBeVisible();

  await seccion(page, "Ajustes").click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/entrar/);
  await expect(page.getByText("Canela")).toHaveCount(0);
});

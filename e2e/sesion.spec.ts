import { expect, test, type Page } from "@playwright/test";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
);
const CORREOS = "http://127.0.0.1:54324/api/v1";

async function entrar(page: Page, correo: string) {
  await page.getByLabel("Correo").fill(correo);
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await expect(page.getByLabel(/código/i)).toBeVisible();

  let codigo = "";
  await expect(async () => {
    const lista = await page.request.get(`${CORREOS}/search?query=to:${correo}`);
    const { messages } = await lista.json();
    const mensaje = await page.request.get(`${CORREOS}/message/${messages[0].ID}`);
    codigo = /\b\d{6}\b/.exec((await mensaje.json()).Text)![0];
  }).toPass({ timeout: 10_000 });

  await page.getByLabel(/código/i).fill(codigo);
  await page.locator("form button[type=submit]").click();
}

test("entrar con código, poner el nombre y salir", async ({ page }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  await page.goto("/gastos");
  await entrar(page, `ana-${Date.now()}@example.com`);

  await expect(page).toHaveURL(/\/bienvenida/);
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Guardar y continuar" }).click();
  await expect(page).toHaveURL(/\/gastos$/);

  // Con sesión, la portada lleva directo a Hoy.
  await page.goto("/");
  await expect(page).toHaveURL(/\/hoy$/);

  await page.goto("/ajustes");
  await expect(page.getByLabel("Tu nombre")).toHaveValue("Ana");
  await page.getByRole("button", { name: /cerrar sesión/i }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "¿Ya le dieron de comer?" })).toBeVisible();
  await page.goto("/hoy");
  await expect(page).toHaveURL(/\/entrar/);
});

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_LOCAL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_LOCAL);
const CORREOS = "http://127.0.0.1:54324/api/v1";

async function entrar(page: Page, correo: string) {
  await page.goto("/mascotas");
  await page.getByLabel("Correo").fill(correo);
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  let codigo = "";
  await expect(async () => {
    const lista = await (await fetch(`${CORREOS}/search?query=to:${correo}`)).json();
    const cuerpo = await (await fetch(`${CORREOS}/message/${lista.messages[0].ID}`)).json();
    codigo = /\b\d{6}\b/.exec(cuerpo.Text)![0];
  }).toPass({ timeout: 10_000 });
  await page.getByLabel(/código/i).fill(codigo);
  await page.locator("form button[type=submit]").click();
  await page.getByLabel("Tu nombre").fill("Ana María Fernández");
  await page.getByRole("button", { name: "Guardar y continuar" }).click();
  await expect(page).toHaveURL(/\/mascotas$/);
}

/** Contraste, etiquetas, títulos y orden, según axe. */
async function sinFallas(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Los avisos entran con una transición: a medio camino, el contraste no es el final.
  await page.evaluate(async () => {
    const conFin = document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.allSettled(conFin.map((a) => a.finished));
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    // Los días dicen "miércoles, 30 de diciembre" donde se ve "mié 30": se oye mejor así.
    .disableRules(["label-content-name-mismatch"])
    .analyze();
  expect(violations.map((v) => `${page.url()} ${v.id}: ${v.nodes[0].html}`)).toEqual([]);
}

/** Con la letra al doble nada se sale de la pantalla y el título se lee entero. */
async function conLetraGrande(page: Page) {
  const estilo = await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  const medidas = await page.evaluate(() => {
    const titulo = document.querySelector("h1")!;
    return {
      sobra: document.documentElement.scrollWidth - window.innerWidth,
      cortado: titulo.scrollHeight - titulo.clientHeight > 3,
      anchoTitulo: titulo.clientWidth,
    };
  });
  expect(medidas.sobra, page.url()).toBeLessThanOrEqual(0);
  expect(medidas.cortado, page.url()).toBe(false);
  expect(medidas.anchoTitulo, page.url()).toBeGreaterThan(100);
  await estilo.evaluate((nodo) => (nodo as Element).remove());
}

test("la letra sigue el tamaño elegido en el celular", async ({ page }) => {
  await page.goto("/privacidad");
  await expect(page.locator('meta[name="text-scale"]')).toHaveAttribute("content", "scale");
  // Un tamaño fijo en html anularía lo que eligió la persona.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("16px");
});

test("la portada se lee con lector y con la letra al doble", async ({ page }) => {
  await page.goto("/");
  await sinFallas(page);
  await conLetraGrande(page);
});

test("las pantallas se leen con lector y con la letra al doble", async ({ page }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  test.setTimeout(120_000);
  await entrar(page, `lectura-${Date.now()}@example.com`);

  await page.goto("/mascotas/nueva");
  await sinFallas(page);
  await conLetraGrande(page);
  await page.getByLabel("Nombre", { exact: true }).fill("Misha");
  await page.getByRole("button", { name: "Agregar mascota" }).click();
  await expect(page).toHaveURL(/\/rutina/);
  await sinFallas(page);
  await conLetraGrande(page);
  await page.getByRole("button", { name: /^Empezar con/ }).click();
  await expect(page).not.toHaveURL(/\/rutina/);

  await page.goto("/mascotas");
  const mascota = (await page.getByRole("link", { name: /Misha/ }).first().getAttribute("href"))!;
  const rutas = [
    "/hoy",
    `/hoy?mes=${new Date().toISOString().slice(0, 7)}`,
    "/cuidados",
    "/cuidados/nuevo",
    "/cuidados/calendario",
    "/sintomas/nuevo",
    "/gastos",
    "/ajustes",
    "/ajustes/avisos",
    "/ajustes/cuenta",
    mascota,
    ...["emergencia", "personas", "peso", "salud", "sintomas", "plantillas", "resumen", "carne"].map(
      (parte) => `${mascota}/${parte}`,
    ),
  ];
  for (const ruta of rutas) {
    await page.goto(ruta);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await sinFallas(page);
    await conLetraGrande(page);
  }

  // Una hoja abierta y una mascota que no existe.
  await page.goto("/hoy");
  await page.getByRole("button", { name: "Anotar" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await sinFallas(page);
  await page.goto("/hoy");
  await page.getByRole("button", { name: "Mandar por WhatsApp" }).click();
  await expect(page.getByRole("dialog", { name: "Mandar los pendientes" })).toBeVisible();
  await sinFallas(page);
  await page.goto("/mascotas/00000000-0000-4000-8000-000000000000");
  await expect(page.getByRole("heading", { level: 1, name: "No encontramos esto" })).toBeVisible();
});

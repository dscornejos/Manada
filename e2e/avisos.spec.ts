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

async function entrarANuevaCuenta(page: Page) {
  const correo = `avisos-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await page.goto("/ajustes/avisos");
  await entrar(page, correo);
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Guardar y continuar" }).click();
  await expect(page).toHaveURL(/\/ajustes\/avisos$/);
  return correo;
}

/** El navegador de pruebas no tiene servicio de push: se imita solo esa parte. */
async function imitarPush(page: Page) {
  const endpoint = `https://push.example/${Date.now()}-${Math.random()}`;
  await page.addInitScript((endpoint) => {
    let permiso: NotificationPermission = "default";
    Object.defineProperty(Notification, "permission", { get: () => permiso });
    Notification.requestPermission = async () => (permiso = "granted");

    let actual: unknown = null;
    PushManager.prototype.getSubscription = async () => actual as PushSubscription | null;
    PushManager.prototype.subscribe = async (opciones) => {
      actual = {
        endpoint,
        options: { applicationServerKey: (opciones!.applicationServerKey as Uint8Array).buffer },
        toJSON: () => ({ endpoint, keys: { p256dh: "clave", auth: "secreto" } }),
        unsubscribe: async () => {
          actual = null;
          return true;
        },
      };
      return actual as PushSubscription;
    };
  }, endpoint);
}

test("activar avisos, elegir la hora y quitar el dispositivo", async ({ page }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (error) => errores.push(error.message));
  await imitarPush(page);
  await entrarANuevaCuenta(page);

  await expect(page.getByText("Todavía no activaste los avisos")).toBeVisible();
  await page.getByRole("button", { name: "Activar avisos" }).click();
  await expect(page.getByText("Avisos activados.")).toBeVisible();
  await expect(page.getByText(/Este dispositivo\. Desde el/)).toBeVisible();

  // El service worker de verdad quedó instalado.
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL),
  ).toMatch(/\/sw\.js$/);

  await page.getByLabel("Hora del aviso").fill("19:30");
  await page.getByRole("button", { name: "Guardar hora" }).click();
  await expect(page.getByText("Hora guardada.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Hora del aviso")).toHaveValue("19:30");

  // La imitación no sobrevive a recargar: se vuelve a activar el mismo dispositivo.
  await page.getByRole("button", { name: "Activar avisos" }).click();
  await expect(page.getByText("Avisos activados.")).toBeVisible();
  await page.getByRole("button", { name: /^Quitar/ }).click();
  await expect(page.getByText("Todavía no activaste los avisos")).toBeVisible();
  await expect(page.getByRole("button", { name: "Activar avisos" })).toBeVisible();
  expect(errores).toEqual([]);
});

test("al cerrar sesión, el dispositivo deja de estar registrado", async ({ page }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  await imitarPush(page);
  const correo = await entrarANuevaCuenta(page);
  await page.getByRole("button", { name: "Activar avisos" }).click();
  await expect(page.getByText("Avisos activados.")).toBeVisible();

  await page.getByRole("link", { name: "Volver a Ajustes" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).not.toHaveURL(/\/ajustes/);

  // Entrar otra vez muestra que la base ya no lo tiene.
  await page.goto("/ajustes/avisos");
  await entrar(page, correo);
  await expect(page.getByText("Todavía no activaste los avisos")).toBeVisible();
});

test("la primera mascota: rutina, sugerencias y permiso para avisar", async ({ page }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (error) => errores.push(error.message));
  await imitarPush(page);
  await entrarANuevaCuenta(page);
  await page.goto("/mascotas/nueva");
  await page.getByLabel("Nombre", { exact: true }).fill("Toby");
  await page.getByRole("button", { name: "Agregar mascota" }).click();

  // La rutina ya viene elegida; se cambia con teclado y puede llevar algo propio.
  const paseo = page.getByRole("switch", { name: "Paseo de la mañana" });
  await expect(page.getByRole("button", { name: "Empezar con 3 cuidados" })).toBeVisible();
  await paseo.press("Space");
  await expect(page.getByLabel("Hora de paseo de la mañana")).toHaveValue("08:00");
  await paseo.press("Space");
  await page.getByRole("button", { name: "Otro cuidado diario" }).click();
  await page.getByRole("button", { name: "Empezar con 4 cuidados" }).click();
  await expect(page.getByText("Escribe qué hay que hacer.")).toBeVisible();
  await page.getByLabel("Qué hay que hacer").fill("Cepillarlo");
  await page.getByRole("button", { name: "Empezar con 4 cuidados" }).click();

  // Sin elegir nada, el mensaje sale junto al botón, a la vista.
  await expect(page).toHaveURL(/\/plantillas\?alta=1$/);
  await page.getByRole("button", { name: "Agregar al calendario" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeInViewport();
  await page.getByRole("link", { name: "Omitir por ahora" }).click();

  // En Hoy, con algo por delante, ofrece avisar. Una sola vez.
  await expect(page).toHaveURL(/\/hoy$/);
  const hoja = page.getByRole("dialog", { name: "¿Te avisamos cuando le toque a Toby?" });
  await hoja.getByRole("button", { name: "Sí, avísame" }).click();
  await expect(page.getByText(/Este dispositivo recibirá/)).toBeVisible();
  await page.getByRole("button", { name: "Entendido" }).click();
  await page.reload();
  await expect(page.getByRole("link", { name: "Cepillarlo" }).first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Nada empieza atrasado.
  await expect(page.getByRole("heading", { name: "Atrasado" })).toHaveCount(0);
  expect(errores).toEqual([]);
});

test.describe("en iPhone, sin instalar", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
    viewport: { width: 390, height: 844 },
  });

  test("guía para agregarla a la pantalla de inicio", async ({ page }) => {
    test.skip(!LOCAL, "Falta el Supabase local");
    await entrarANuevaCuenta(page);
    await expect(page.getByText("Primero agrega Manada")).toBeVisible();
    await expect(page.getByRole("button", { name: "Activar avisos" })).toBeHidden();
    await page.getByRole("link", { name: "Ver los pasos, uno por uno" }).click();
    await expect(page.getByRole("heading", { name: "Toca Compartir" })).toBeVisible();
    await page.getByRole("button", { name: "Ya lo toqué" }).click();
    await expect(page.getByRole("heading", { name: "Elige Agregar a inicio" })).toBeFocused();
    await page.getByRole("button", { name: "Ya lo elegí" }).click();
    await page.getByRole("button", { name: "Ya la agregué" }).click();
    await expect(page.getByText("Paso 4 de 4")).toBeVisible();
    await page.getByRole("button", { name: "Volver al paso 3" }).click();
    await expect(page.getByRole("heading", { name: "Toca Agregar" })).toBeFocused();
  });
});

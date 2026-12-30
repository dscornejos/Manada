import { AxeBuilder } from "@axe-core/playwright";
import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type Page } from "@playwright/test";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_API = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_API);
const CORREOS = "http://127.0.0.1:54324/api/v1";

/** Una cuenta nueva con sesión, y las cookies que la app espera. */
async function cuenta(nombre: string) {
  const galletas = new Map<string, string>();
  const supabase = createServerClient(URL_API, CLAVE, {
    cookies: {
      getAll: () => [...galletas].map(([name, value]) => ({ name, value })),
      setAll: (nuevas) => nuevas.forEach(({ name, value }) => galletas.set(name, value)),
    },
  });
  const correo = `${nombre.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

  const envio = await supabase.auth.signInWithOtp({ email: correo });
  expect(envio.error).toBeNull();
  let codigo = "";
  await expect(async () => {
    const { messages } = await (await fetch(`${CORREOS}/search?query=to:${correo}`)).json();
    const mensaje = await (await fetch(`${CORREOS}/message/${messages[0].ID}`)).json();
    codigo = /\b\d{6}\b/.exec(mensaje.Text)![0];
  }).toPass({ timeout: 10_000 });

  const { data, error } = await supabase.auth.verifyOtp({
    email: correo,
    token: codigo,
    type: "email",
  });
  expect(error).toBeNull();
  const id = data.user!.id;
  await supabase.from("profiles").update({ display_name: nombre }).eq("id", id);

  return { supabase, galletas, id };
}

async function abrir(browser: Browser, galletas: Map<string, string>, baseURL: string) {
  const contexto = await browser.newContext({ locale: "es-PE" });
  await contexto.addCookies([...galletas].map(([name, value]) => ({ name, value, url: baseURL })));
  const page = await contexto.newPage();
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return { page, errores };
}

async function anotar(page: Page, monto: string, categoria: string) {
  await page.getByLabel("Monto en soles").fill(monto);
  await page.getByLabel("Categoría").selectOption({ label: categoria });
  await page.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(page.getByRole("status")).toContainText("Guardado");
  // Queda listo para anotar otro.
  await expect(page.getByLabel("Monto en soles")).toHaveValue("");
}

const total = (page: Page) => page.getByText("Total del mes").locator("..");

test("anotar, corregir y borrar gastos según el rol", async ({ browser, baseURL }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  test.setTimeout(60_000);

  const dueno = await cuenta("Ana");
  const cuidador = await cuenta("Beto");
  const lector = await cuenta("Caro");

  const { data: mascota, error } = await dueno.supabase.rpc("create_pet", {
    p_name: "Luna",
    p_species: "dog",
  });
  expect(error).toBeNull();
  for (const [persona, rol] of [
    [cuidador, "caregiver"],
    [lector, "viewer"],
  ] as const) {
    const invitacion = await dueno.supabase
      .rpc("create_invitation", { p_pet_id: mascota, p_role: rol })
      .single<{ token: string }>();
    const aceptada = await persona.supabase.rpc("accept_invitation", {
      p_token: invitacion.data!.token,
    });
    expect(aceptada.error).toBeNull();
  }

  // Dueña: primero un error, que no borra lo escrito.
  const ana = await abrir(browser, dueno.galletas, baseURL!);
  await ana.page.goto("/gastos");
  await expect(ana.page.getByRole("heading", { name: "Sin gastos anotados" })).toBeVisible();
  // El formulario y el total del mes están a la vista sin tocar nada.
  await expect(ana.page.getByLabel("Monto en soles")).toBeInViewport();
  await expect(ana.page.getByRole("link", { name: /Ver lo que se gastó/ })).toBeInViewport();
  await ana.page.getByLabel("Monto en soles").fill("gratis");
  await ana.page.getByLabel("Nota (opcional)").fill("Saco grande");
  await ana.page.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(ana.page.getByText("Escribe un monto mayor que cero")).toBeVisible();
  await expect(ana.page.getByText("Elige una categoría.")).toBeVisible();
  await expect(ana.page.getByLabel("Monto en soles")).toHaveValue("gratis");
  await expect(ana.page.getByLabel("Nota (opcional)")).toHaveValue("Saco grande");
  await ana.page.getByLabel("Monto en soles").fill("120,50");
  await ana.page.getByLabel("Categoría").selectOption({ label: "Comida" });
  await ana.page.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(total(ana.page)).toContainText("120.50");
  await expect(ana.page.getByRole("link", { name: /Ver lo que se gastó/ })).toContainText("120.50");

  // Cuidador: agrega y corrige solo lo suyo.
  const beto = await abrir(browser, cuidador.galletas, baseURL!);
  await beto.page.goto("/gastos");
  await anotar(beto.page, "80", "Veterinario");
  await expect(total(beto.page)).toContainText("200.50");
  await expect(beto.page.getByRole("link", { name: /^Editar/ })).toHaveCount(1);
  await beto.page.getByRole("link", { name: /Editar Veterinario/ }).click();
  // Gastos también tiene un campo de monto: hay que estar ya en la otra pantalla.
  await expect(beto.page.getByRole("heading", { name: "Editar gasto" })).toBeVisible();
  await expect(beto.page.getByLabel("Monto en soles")).toHaveValue("80.00");
  await beto.page.getByLabel("Monto en soles").fill("90");
  await beto.page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(total(beto.page)).toContainText("210.50");

  const ajeno = await cuidador.supabase.from("expenses").select("id").eq("amount", 120.5).single();
  await beto.page.goto(`/gastos/${ajeno.data!.id}`);
  await expect(
    beto.page.getByRole("heading", { name: "No puedes cambiar este gasto" }),
  ).toBeVisible();

  // Solo lectura: ve todo y no cambia nada.
  const caro = await abrir(browser, lector.galletas, baseURL!);
  await caro.page.goto("/gastos");
  await expect(total(caro.page)).toContainText("210.50");
  await expect(caro.page.getByRole("button", { name: /Anotar|Guardar gasto/ })).toHaveCount(0);
  await expect(caro.page.getByRole("link", { name: /^Editar/ })).toHaveCount(0);
  await caro.page.goto("/gastos/nuevo");
  await expect(caro.page).toHaveURL(/\/gastos$/);

  // Mes anterior vacío; la dueña borra el gasto del cuidador.
  await ana.page.goto("/gastos");
  await ana.page.getByRole("link", { name: "Anterior" }).click();
  await expect(ana.page.getByRole("heading", { name: "Sin gastos anotados" })).toBeVisible();
  await ana.page.getByRole("link", { name: "Siguiente" }).click();
  await ana.page.getByRole("link", { name: /Editar Veterinario/ }).click();
  await ana.page.getByRole("button", { name: "Borrar gasto" }).click();
  await ana.page.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(total(ana.page)).toContainText("120.50");

  // Con otra mascota, se elige por su nombre y el gasto queda en la elegida.
  const otra = await dueno.supabase.rpc("create_pet", { p_name: "Michi", p_species: "cat" });
  expect(otra.error).toBeNull();
  // El atajo del ícono de la app llega al formulario.
  await ana.page.goto("/gastos/nuevo");
  await expect(ana.page).toHaveURL(/\/gastos$/);
  const mascotas = ana.page.getByRole("group", { name: "Mascota" });
  await expect(mascotas.getByRole("radio")).toHaveCount(2);
  // Ninguna viene marcada, y sin elegir no se guarda: el foco va a lo primero que falta.
  await expect(mascotas.getByRole("radio", { checked: true })).toHaveCount(0);
  await ana.page.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(ana.page.getByText("Elige una mascota.")).toBeVisible();
  await expect(ana.page.getByLabel("Monto en soles")).toBeFocused();
  await mascotas.getByRole("radio", { name: "Luna" }).check();
  await expect(ana.page.getByLabel("Quién pagó").getByRole("option")).toHaveCount(3);
  await mascotas.getByRole("radio", { name: "Luna" }).press("ArrowDown");
  await expect(mascotas.getByRole("radio", { name: "Michi" })).toBeChecked();
  // Beto no cuida a Michi: solo se ofrece a Ana.
  await expect(ana.page.getByLabel("Quién pagó").getByRole("option")).toHaveText(["Ana"]);
  await ana.page.getByLabel("Monto en soles").fill("15");
  await ana.page.getByLabel("Categoría").selectOption({ label: "Accesorios" });
  await ana.page.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(ana.page.getByRole("status")).toHaveText(/^Guardado: S\/.15\.00 en \S+ de \d{4}\.$/);
  await expect(ana.page.getByText(/^Michi · .* · Pagó Ana$/)).toBeVisible();

  // Al filtrar por una mascota, el formulario queda en ella y conserva lo escrito.
  await mascotas.getByRole("radio", { name: "Luna" }).check();
  await ana.page.getByLabel("Monto en soles").fill("7");
  const filtro = ana.page.getByRole("navigation", { name: "Filtrar por mascota" });
  await filtro.getByRole("link", { name: "Michi" }).click();
  await expect(filtro.getByRole("link", { name: "Michi" })).toHaveAttribute("aria-current", "page");
  await expect(mascotas.getByRole("radio", { name: "Michi" })).toBeChecked();
  await expect(ana.page.getByLabel("Monto en soles")).toHaveValue("7");
  await filtro.getByRole("link", { name: "Todas" }).click();
  await expect(filtro.getByRole("link", { name: "Todas" })).toHaveAttribute("aria-current", "page");
  await expect(mascotas.getByRole("radio", { name: "Michi" })).toBeChecked();

  expect([...ana.errores, ...beto.errores, ...caro.errores]).toEqual([]);
});

test("las cuentas dicen quién le debe a quién y cada persona elige entre quiénes", async ({
  browser,
  baseURL,
}) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  test.setTimeout(60_000);

  const dueno = await cuenta("Ana");
  const cuidador = await cuenta("Beto");
  const lector = await cuenta("Caro");
  const crear = async (nombre: string) => {
    const { data, error } = await dueno.supabase.rpc("create_pet", { p_name: nombre, p_species: "dog" });
    expect(error).toBeNull();
    return data as string;
  };
  const luna = await crear("Luna");
  const michi = await crear("Michi");
  for (const [persona, rol] of [
    [cuidador, "caregiver"],
    [lector, "viewer"],
  ] as const) {
    const invitacion = await dueno.supabase
      .rpc("create_invitation", { p_pet_id: luna, p_role: rol })
      .single<{ token: string }>();
    const aceptada = await persona.supabase.rpc("accept_invitation", { p_token: invitacion.data!.token });
    expect(aceptada.error).toBeNull();
  }
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
  const gasto = (pet_id: string, amount: number, paid_by: string, currency = "PEN") => ({
    pet_id,
    amount,
    paid_by,
    currency,
    category: "food" as const,
    spent_on: hoy,
  });
  const anotados = await dueno.supabase.from("expenses").insert([
    gasto(luna, 100, dueno.id),
    gasto(luna, 20, cuidador.id),
    // Otra moneda no se mezcla con los soles.
    gasto(luna, 999, cuidador.id, "USD"),
    gasto(michi, 50, dueno.id),
  ]);
  expect(anotados.error).toBeNull();

  const cuentas = (page: Page) =>
    page.getByRole("heading", { name: "Cuentas de Luna" }).locator("../..");
  const ana = await abrir(browser, dueno.galletas, baseURL!);
  const beto = await abrir(browser, cuidador.galletas, baseURL!);
  const caro = await abrir(browser, lector.galletas, baseURL!);
  for (const { page } of [ana, beto, caro]) await page.goto("/gastos");

  // Sin elegir nada: dueña y cuidador, en partes iguales. Cada quien lo lee a su manera.
  await expect(cuentas(ana.page)).toContainText("en partes iguales entre Ana y Beto.");
  await expect(cuentas(ana.page).getByRole("listitem")).toHaveText(/^Beto te debeS\/.40\.00$/);
  await expect(cuentas(beto.page).getByRole("listitem")).toHaveText(/^Le debes a AnaS\/.40\.00$/);
  await expect(cuentas(caro.page).getByRole("listitem")).toHaveText(/^Beto le debe a AnaS\/.40\.00$/);
  // A Michi solo la cuida Ana: no hay nada que dividir.
  await expect(ana.page.getByRole("heading", { name: /^Cuentas de/ })).toHaveCount(1);

  // Beto no paga gastos: se le devuelve lo que puso. Sin nadie marcado, no se guarda.
  await ana.page.getByRole("button", { name: /Cambiar entre quiénes/ }).click();
  const hoja = ana.page.getByRole("dialog");
  await expect(hoja.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await hoja.getByRole("checkbox", { name: "Ana" }).uncheck();
  await hoja.getByRole("checkbox", { name: "Beto" }).uncheck();
  await hoja.getByRole("button", { name: "Guardar" }).click();
  await expect(hoja.getByText("Elige al menos a una persona.")).toBeVisible();
  await hoja.getByRole("checkbox", { name: "Ana" }).check();
  const { violations } = await new AxeBuilder({ page: ana.page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  await hoja.getByRole("button", { name: "Guardar" }).click();
  await expect(hoja).toBeHidden();
  await expect(cuentas(ana.page)).toContainText("le toca todo a Ana.");
  await expect(cuentas(ana.page).getByRole("listitem")).toHaveText(/^Le debes a BetoS\/.20\.00$/);
  await ana.page.reload();
  await expect(cuentas(ana.page)).toContainText("le toca todo a Ana.");

  // Es solo su vista: a Beto no le cambia. Quien es de solo lectura también puede calcular.
  await beto.page.reload();
  await expect(cuentas(beto.page)).toContainText("entre Ana y Beto.");
  await caro.page.getByRole("button", { name: /Cambiar entre quiénes/ }).click();
  await caro.page.getByRole("checkbox", { name: "Caro" }).check();
  await caro.page.getByRole("dialog").getByRole("button", { name: "Guardar" }).click();
  await expect(cuentas(caro.page).getByRole("listitem")).toHaveText([
    /^Le debes a AnaS\/.40\.00$/,
    /^Beto le debe a AnaS\/.20\.00$/,
  ]);

  // Con la letra al doble y en un celular angosto nada se sale.
  await caro.page.setViewportSize({ width: 320, height: 700 });
  await caro.page.addStyleTag({ content: "html { font-size: 200% !important }" });
  expect(
    await caro.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

  expect([...ana.errores, ...beto.errores, ...caro.errores]).toEqual([]);
});

test("sin conexión, un gasto no pierde lo escrito", async ({ browser, baseURL }) => {
  test.skip(!LOCAL, "Falta el Supabase local");

  const dueno = await cuenta("Ana");
  const { error } = await dueno.supabase.rpc("create_pet", { p_name: "Luna", p_species: "dog" });
  expect(error).toBeNull();

  const { page } = await abrir(browser, dueno.galletas, baseURL!);
  await page.goto("/gastos");
  await page.getByLabel("Monto en soles").fill("45.50");
  await page.getByLabel("Categoría").selectOption({ label: "Comida" });
  await page.getByLabel("Nota (opcional)").fill("Saco grande");

  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(page.getByText("No pudimos confirmar que se guardó")).toBeVisible();
  await expect(page.getByLabel("Monto en soles")).toHaveValue("45.50");
  await expect(page.getByLabel("Categoría")).toHaveValue("food");
  await expect(page.getByLabel("Nota (opcional)")).toHaveValue("Saco grande");

  await page.context().setOffline(false);
  await page.getByRole("button", { name: "Guardar gasto" }).click();
  await expect(page.getByRole("status")).toContainText("Guardado");
});

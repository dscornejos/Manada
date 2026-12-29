import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { hoyEn, sumarDias } from "../src/lib/fechas";
import { textoPlazo } from "../src/features/miembros/roles";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_SUPABASE);
const CORREOS = "http://127.0.0.1:54324/api/v1";

test.skip(!LOCAL, "Falta el Supabase local");

let serie = 0;
const correoDe = (nombre: string) =>
  `${nombre.toLowerCase()}-${Date.now()}-${process.pid}-${serie++}@example.com`;

async function codigoDe(correo: string) {
  let codigo = "";
  await expect(async () => {
    const lista = await fetch(`${CORREOS}/search?query=to:${correo}`);
    const { messages } = await lista.json();
    const mensaje = await fetch(`${CORREOS}/message/${messages[0].ID}`);
    codigo = /\b\d{6}\b/.exec((await mensaje.json()).Text)![0];
  }).toPass({ timeout: 10_000 });
  return codigo;
}

/** Una persona con cuenta y nombre, con la sesión ya abierta en su propio navegador. */
async function persona(browser: Browser, nombre: string) {
  const galletas = new Map<string, string>();
  const supabase = createServerClient(
    URL_SUPABASE,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => [...galletas].map(([name, value]) => ({ name, value })),
        setAll: (nuevas) => nuevas.forEach(({ name, value }) => galletas.set(name, value)),
      },
    },
  );
  const email = correoDe(nombre);
  expect((await supabase.auth.signInWithOtp({ email })).error).toBeNull();
  const sesion = await supabase.auth.verifyOtp({
    email,
    token: await codigoDe(email),
    type: "email",
  });
  expect(sesion.error).toBeNull();
  const id = sesion.data.user!.id;
  await supabase.from("profiles").update({ display_name: nombre }).eq("id", id);

  const contexto = await browser.newContext();
  await contexto.addCookies(
    [...galletas].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })),
  );
  return { page: await contexto.newPage(), supabase };
}

async function duena(browser: Browser, mascota: string) {
  const ana = await persona(browser, "Ana");
  const { data, error } = await ana.supabase.rpc("create_pet", { p_name: mascota, p_species: "dog" });
  expect(error).toBeNull();
  return { ...ana, ruta: `/mascotas/${data}/personas` };
}

function vigilarConsola(page: Page) {
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return errores;
}

async function invitar(page: Page, rol: "Cuidador" | "Solo lectura") {
  await page.getByRole("button", { name: "Invitar a alguien" }).click();
  if (rol === "Solo lectura") {
    await page.getByRole("button", { name: "Cambiar lo que podrá hacer" }).click();
    await page.getByRole("radio", { name: rol }).check();
  }
  return enviarLink(page);
}

/** Toca enviar con lo elegido en la hoja, sin cerrarla. */
async function tocarEnviar(page: Page) {
  // El menú de compartir es del celular: aquí solo se guarda lo que recibiría.
  await page.evaluate(() => {
    navigator.share = async (datos) => void (document.body.dataset.enviado = datos!.url);
  });
  await page.getByRole("button", { name: "Enviar invitación" }).click();
  await expect(page.getByText(/^Listo\. Cuando acepte/)).toBeVisible();
  const link = await page.evaluate(() => document.body.dataset.enviado!);
  return new URL(link).pathname;
}

async function enviarLink(page: Page) {
  const link = await tocarEnviar(page);
  await page.getByRole("button", { name: "Cerrar" }).click();
  return link;
}

const fila = (page: Page, nombre: string) =>
  page.getByRole("list", { name: /Personas que cuidan/ }).getByRole("listitem").filter({ hasText: nombre });

test("quien recibe el link crea su cuenta, acepta y solo puede ver", async ({ page, browser }) => {
  const ana = await duena(browser, "Luna");
  await ana.page.goto(ana.ruta);
  const link = await invitar(ana.page, "Solo lectura");
  await expect(ana.page.getByRole("heading", { name: "Links sin usar" })).toBeVisible();

  const errores = vigilarConsola(page);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Te invitaron a cuidar a Luna" })).toBeVisible();
  await expect(page.getByText("Podrás ver, sin cambiar nada")).toBeVisible();
  await page.getByRole("link", { name: "Entrar para aceptar" }).click();

  const correo = correoDe("Leo");
  await page.getByLabel("Correo").fill(correo);
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await page.getByLabel(/código/i).fill(await codigoDe(correo));
  await page.locator("form button[type=submit]").click();
  await page.getByLabel("Tu nombre").fill("Leo");
  await page.getByRole("button", { name: "Guardar y continuar" }).click();

  // Vuelve a la misma invitación, no a la pantalla inicial.
  await expect(page).toHaveURL(new RegExp(`${link}$`));
  await page.getByRole("button", { name: "Aceptar y entrar" }).click();
  await expect(page.getByText("Ya eres parte de la manada de Luna.")).toBeVisible();
  await expect(fila(page, "Leo (tú)")).toContainText("Solo lectura");
  await expect(fila(page, "Ana")).toContainText("Dueño");
  await expect(page.getByRole("button", { name: /Invitar|Cambiar/ })).toHaveCount(0);
  expect(errores).toEqual([]);
});

test("un dueño invita, asciende, retira y anula", async ({ browser }) => {
  const [ana, beto, caro] = await Promise.all([
    duena(browser, "Michi"),
    persona(browser, "Beto"),
    persona(browser, "Caro"),
  ]);
  const errores = vigilarConsola(ana.page);
  await ana.page.goto(ana.ruta);
  await expect(ana.page.getByText(/Eres el único dueño/)).toBeVisible();
  const [link, anulado] = [
    await invitar(ana.page, "Cuidador"),
    await invitar(ana.page, "Solo lectura"),
  ];

  // Anular deja el link sin efecto, sin decir de qué mascota era.
  await ana.page.getByRole("button", { name: /Anular link de Solo lectura/ }).click();
  await expect(ana.page.getByText("Link anulado. Ya nadie puede usarlo.")).toBeVisible();
  await caro.page.goto(anulado);
  await expect(caro.page.getByRole("heading", { name: "Este link ya no sirve" })).toBeVisible();
  await expect(caro.page.getByText("Michi")).toHaveCount(0);

  // Beto acepta como cuidador; el mismo link ya no le sirve a Caro.
  await beto.page.goto(link);
  await beto.page.getByRole("button", { name: "Aceptar y entrar" }).click();
  await expect(fila(beto.page, "Beto (tú)")).toContainText("Cuidador");
  await expect(beto.page.getByRole("button", { name: /Invitar|Cambiar/ })).toHaveCount(0);
  await caro.page.goto(link);
  await expect(caro.page.getByRole("heading", { name: "Este link ya no sirve" })).toBeVisible();
  await caro.page.goto(ana.ruta);
  await expect(caro.page.getByText("Michi")).toHaveCount(0);

  // La última dueña no puede dejar su rol.
  await ana.page.reload();
  await ana.page.getByRole("button", { name: "Cambiar a Ana" }).click();
  await ana.page.getByRole("radio", { name: "Cuidador" }).check();
  await ana.page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(ana.page.getByRole("dialog").getByText(/haz dueño a otra persona/i)).toBeVisible();
  await expect(ana.page.getByRole("radio", { name: "Cuidador" })).toBeChecked();
  await ana.page.getByRole("button", { name: "Cerrar" }).click();

  // Asciende a Beto, que ya puede invitar.
  await ana.page.getByRole("button", { name: "Cambiar a Beto" }).click();
  await ana.page.getByRole("radio", { name: "Dueño" }).check();
  await ana.page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(ana.page.getByText("El rol de Beto ahora es Dueño.")).toBeVisible();
  await expect(fila(ana.page, "Beto")).toContainText("Dueño");
  await beto.page.reload();
  const linkDeBeto = await invitar(beto.page, "Cuidador");

  // Al retirarlo pierde el acceso y el link que se guardó.
  await ana.page.getByRole("button", { name: "Cambiar a Beto" }).click();
  await ana.page.getByRole("button", { name: "Retirar a Beto" }).click();
  await ana.page.getByRole("button", { name: "Sí, retirar a Beto" }).click();
  await expect(ana.page.getByText(/Retiraste a Beto/)).toBeVisible();
  await expect(fila(ana.page, "Beto")).toHaveCount(0);
  await beto.page.goto(linkDeBeto);
  await expect(beto.page.getByRole("heading", { name: "Este link ya no sirve" })).toBeVisible();
  await beto.page.goto(ana.ruta);
  await expect(beto.page.getByText("Michi")).toHaveCount(0);
  expect(errores).toEqual([]);
});

test("un cuidador puede salir por su cuenta, solo con el teclado", async ({ browser }) => {
  const [ana, beto] = await Promise.all([duena(browser, "Toby"), persona(browser, "Beto")]);
  await ana.page.goto(ana.ruta);
  await beto.page.goto(await invitar(ana.page, "Cuidador"));
  await beto.page.getByRole("button", { name: "Aceptar y entrar" }).press("Enter");
  await beto.page.getByRole("button", { name: "Dejar de cuidar a Toby" }).press("Enter");
  await beto.page.getByRole("button", { name: "Sí, salir" }).press("Enter");
  await expect(beto.page).toHaveURL(/\/mascotas$/);
  await ana.page.reload();
  await expect(fila(ana.page, "Beto")).toHaveCount(0);
});

test("un cuidador por unos días entra y sale solo en sus fechas", async ({ browser }) => {
  const [ana, beto] = await Promise.all([duena(browser, "Nina"), persona(browser, "Beto")]);
  const id = ana.ruta.split("/")[2];
  const hoy = hoyEn("America/Lima");
  const [desde, hasta] = [sumarDias(hoy, 2), sumarDias(hoy, 4)];
  const errores = [vigilarConsola(ana.page), vigilarConsola(beto.page)];

  await ana.page.goto(ana.ruta);
  await ana.page.getByRole("button", { name: "Invitar a alguien" }).click();
  const sinFechas = await tocarEnviar(ana.page);
  await ana.page.getByRole("checkbox", { name: "Solo por unos días" }).check();
  await expect(ana.page.getByText(/^Listo\. Cuando acepte/)).toHaveCount(0);
  await ana.page.getByLabel("Primer día").fill(desde);
  await ana.page.getByLabel("Último día").fill(hasta);
  await ana.page.getByLabel(/Indicaciones de la casa/).fill("La comida está en la alacena.");
  const link = await enviarLink(ana.page);
  // Con fechas es otro acceso: no se reenvía el link de antes.
  expect(link).not.toBe(sinFechas);

  // Antes de empezar: sabe cuándo, pero no ve la mascota.
  await beto.page.goto(link);
  await expect(beto.page.getByText(textoPlazo({ desde, hasta }))).toBeVisible();
  await beto.page.getByRole("button", { name: "Aceptar y entrar" }).click();
  await expect(beto.page).toHaveURL(/\/hoy$/);
  await expect(beto.page.getByText(/Podrás ver a Nina desde el/)).toBeVisible();
  expect((await beto.supabase.from("pets").select("id")).data).toEqual([]);

  // Ana adelanta el inicio desde la app.
  await ana.page.reload();
  await expect(fila(ana.page, "Beto")).toContainText(`Cuidador, ${textoPlazo({ desde, hasta })}`);
  await ana.page.getByRole("button", { name: "Cambiar a Beto" }).click();
  await expect(ana.page.getByLabel(/Indicaciones de la casa/)).toHaveValue("La comida está en la alacena.");
  await ana.page.getByLabel("Primer día").fill(hoy);
  await ana.page.getByLabel(/Indicaciones de la casa/).fill("La comida está en la cocina.");
  await ana.page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(ana.page.getByText("Guardaste los cambios de Beto.")).toBeVisible();

  // Durante: entra, lee las indicaciones y puede anotar.
  await beto.page.goto("/hoy");
  await beto.page.getByRole("link", { name: /Tu acceso a Nina termina el/ }).click();
  await expect(beto.page.getByRole("heading", { level: 1, name: "Nina" })).toBeVisible();
  await expect(beto.page.getByText("La comida está en la cocina.")).toBeVisible();
  const pesar = () => beto.supabase.from("weights").insert({ pet_id: id, weighed_on: hoy, kg: 8 });
  expect((await pesar()).error).toBeNull();

  // Abrir después una mascota ajena sí deja un 404 en la consola.
  expect(errores[1]).toEqual([]);

  // Después: la misma sesión, todavía abierta, ya no ve ni anota nada.
  const ayer = { starts_on: sumarDias(hoy, -3), ends_on: sumarDias(hoy, -1) };
  await ana.supabase.from("pet_members").update(ayer).eq("pet_id", id).neq("role", "owner");
  expect((await pesar()).error).not.toBeNull();
  await beto.page.goto(`/mascotas/${id}`);
  await expect(beto.page.getByText("Nina")).toHaveCount(0);
  await beto.page.goto("/hoy");
  await expect(beto.page.getByText(/Tu acceso a Nina terminó el/)).toBeVisible();
  await ana.page.reload();
  await expect(fila(ana.page, "Beto")).toContainText("Su acceso terminó el");

  // Puede salir de la lista por su cuenta, aunque ya no vea la mascota.
  await beto.page.getByRole("button", { name: "Salir de la lista de Nina" }).click();
  await beto.page.getByRole("button", { name: "Sí, salir" }).click();
  await expect(beto.page).toHaveURL(/\/mascotas$/);
  await ana.page.reload();
  await expect(fila(ana.page, "Beto")).toHaveCount(0);
  expect(errores[0]).toEqual([]);
});

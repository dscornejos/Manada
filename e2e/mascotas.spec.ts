import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser, type Page } from "@playwright/test";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_LOCAL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_LOCAL);
const CORREOS = "http://127.0.0.1:54324/api/v1";

// PNG de 1x1, para la foto y el adjunto.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64",
);

async function codigoPara(correo: string, desde: number) {
  let codigo = "";
  await expect(async () => {
    const lista = await (await fetch(`${CORREOS}/search?query=to:${correo}`)).json();
    const mensaje = lista.messages[0];
    expect(Date.parse(mensaje.Created)).toBeGreaterThanOrEqual(desde);
    const cuerpo = await (await fetch(`${CORREOS}/message/${mensaje.ID}`)).json();
    codigo = /\b\d{6}\b/.exec(cuerpo.Text)![0];
  }).toPass({ timeout: 10_000 });
  return codigo;
}

/** Sesión directa con la API, para preparar invitaciones. */
async function cliente(correo: string) {
  const supabase = createClient(URL_LOCAL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const desde = Date.now() - 1000;
  const envio = await supabase.auth.signInWithOtp({ email: correo });
  if (envio.error) throw envio.error;
  const { error } = await supabase.auth.verifyOtp({
    email: correo,
    token: await codigoPara(correo, desde),
    type: "email",
  });
  if (error) throw error;
  return supabase;
}

async function entrar(page: Page, correo: string, nombre?: string) {
  await page.goto("/mascotas");
  await page.getByLabel("Correo").fill(correo);
  // Supabase pide al menos un segundo entre dos códigos.
  await page.waitForTimeout(1100);
  const desde = Date.now() - 1000;
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await page.getByLabel(/código/i).fill(await codigoPara(correo, desde));
  await page.locator("form button[type=submit]").click();
  if (nombre) {
    await page.getByLabel("Tu nombre").fill(nombre);
    await page.getByRole("button", { name: "Guardar y continuar" }).click();
  }
  await expect(page).toHaveURL(/\/mascotas$/);
}

async function persona(browser: Browser, errores: string[]) {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  page.on("console", (m) => m.type() === "error" && errores.push(`${page.url()} ${m.text()}`));
  page.on("pageerror", (e) => errores.push(`${page.url()} ${e.message}`));
  return page;
}

test("perfil, salud y peso con los tres roles", async ({ browser }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  test.setTimeout(90_000);
  const marca = Date.now();
  const correo = (quien: string) => `${quien}-${marca}@example.com`;
  const errores: string[] = [];

  // La dueña crea la mascota.
  const ana = await persona(browser, errores);
  await entrar(ana, correo("ana"), "Ana");
  await expect(ana.getByRole("heading", { name: "Aún no hay mascotas" })).toBeVisible();
  await ana.getByRole("link", { name: "Agregar mascota" }).click();

  // La raza se busca escribiendo y se elige con un toque o con el teclado.
  const raza = ana.getByLabel("Raza (opcional)");
  await raza.pressSequentially("go");
  await expect(raza).toHaveValue("Go");
  await ana.getByRole("option", { name: "Golden retriever" }).click();
  await expect(raza).toHaveValue("Golden retriever");
  await expect(ana.getByRole("listbox")).toHaveCount(0);
  await ana.getByLabel("Especie").selectOption("cat");
  await raza.fill("");
  await raza.pressSequentially("sia");
  await ana.getByRole("option", { name: "Siamés" }).click();
  await expect(raza).toHaveValue("Siamés");
  await ana.getByLabel("Especie").selectOption("dog");
  await raza.fill("");
  await raza.pressSequentially("mes");
  await raza.press("ArrowDown");
  await raza.press("Enter");
  await expect(raza).toHaveValue("Mestizo");

  // Un error conserva lo escrito.
  await ana.getByRole("button", { name: "Agregar mascota" }).click();
  await expect(ana.getByText("Escribe su nombre.")).toBeVisible();
  await expect(ana.getByLabel("Raza (opcional)")).toHaveValue("Mestizo");

  await ana.getByLabel("Nombre", { exact: true }).fill("Toby");
  await ana.getByRole("radio", { name: "Rojo" }).check();
  await ana
    .getByLabel("Foto (opcional)")
    .setInputFiles({ name: "toby.png", mimeType: "image/png", buffer: PNG });
  await ana.getByRole("button", { name: "Agregar mascota" }).click();

  // Primero su rutina, que se puede dejar para después.
  await expect(ana.getByRole("heading", { name: "¿Qué hace Toby cada día?" })).toBeVisible();
  const perfil = new URL(ana.url()).pathname.replace("/rutina", "");
  await ana.getByRole("link", { name: "Lo hago después" }).click();

  // Cuidados sugeridos: avisan una vez que las de salud no están revisadas.
  await expect(ana).toHaveURL(/\/plantillas\?alta=1$/);
  await expect(ana.getByText(/^Son solo ideas\..*no reemplazan a tu veterinario/)).toBeVisible();
  await expect(ana.getByText(/Ningún veterinario las revisó/)).toBeVisible();
  await ana.getByRole("checkbox", { name: "Vacuna antirrábica" }).check();
  await ana.getByRole("checkbox", { name: "Baño" }).check();
  await ana.getByRole("button", { name: "Agregar al calendario" }).click();
  await expect(ana).toHaveURL(/\/hoy$/);
  await ana.goto(perfil);
  const petId = perfil.split("/").at(-1)!;
  await expect(ana.getByRole("heading", { name: "Toby", exact: true })).toBeVisible();
  await expect(ana.locator("main img")).toHaveAttribute("src", /token=/);
  // Personas la ven los tres roles.
  await expect(ana.getByRole("link", { name: /^Personas/ })).toBeVisible();

  // Peso: la coma decimal vale.
  await ana.getByRole("link", { name: /^Peso/ }).click();
  await ana.getByLabel("Peso en kilos").fill("12,4");
  await ana.getByRole("button", { name: "Anotar peso" }).click();
  await expect(ana.getByRole("list", { name: "Historial de peso" })).toContainText("12.4 kg");

  // El gráfico sale con el segundo día: se recorre con el dedo o con el teclado.
  const grafico = ana.getByRole("region", { name: "Cómo cambia" });
  await expect(grafico).toHaveCount(0);
  await ana.getByLabel("Peso en kilos").fill("11");
  await ana.getByLabel("Fecha").fill("2026-01-05");
  await ana.getByRole("button", { name: "Anotar peso" }).click();
  await expect(grafico).toContainText("Subió 1.4 kg desde el 5 de enero de 2026");
  const pesajes = grafico.getByRole("slider", { name: "Recorrer los pesajes" });
  await expect(pesajes).toHaveAttribute("aria-valuetext", /^12\.4 kg, /);
  await pesajes.press("ArrowLeft");
  await expect(pesajes).toHaveAttribute("aria-valuetext", "11 kg, 5 de enero de 2026");
  const zona = grafico.getByTestId("grafico-peso");
  const ancho = (await zona.boundingBox())!.width;
  await zona.tap({ position: { x: ancho - 2, y: 20 } });
  await expect(pesajes).toHaveAttribute("aria-valuetext", /^12\.4 kg, /);
  await zona.tap({ position: { x: 2, y: 20 } });
  await expect(pesajes).toHaveAttribute("aria-valuetext", /^11 kg, /);

  // Al anotar otro peso vuelve a mostrar el último.
  await ana.getByLabel("Peso en kilos").fill("11,5");
  await ana.getByLabel("Fecha").fill("2026-03-05");
  await ana.getByRole("button", { name: "Anotar peso" }).click();
  await expect(pesajes).toHaveAttribute("aria-valuetext", /^12\.4 kg, /);

  // Salud, con adjunto.
  await ana.goto(`${perfil}/salud`);
  await ana.getByRole("link", { name: "Agregar" }).click();
  await ana.getByLabel("Tipo").selectOption("allergy");
  await ana.getByLabel("De qué se trata").fill("Pollo");
  await ana
    .getByLabel("Adjunto (opcional)")
    .setInputFiles({ name: "receta.png", mimeType: "image/png", buffer: PNG });
  await ana.getByRole("button", { name: "Agregar registro" }).click();
  await expect(ana.getByRole("heading", { name: "Pollo" })).toBeVisible();
  await expect(ana.getByText("Anotado por Ana")).toBeVisible();
  await expect(ana.getByRole("link", { name: /Ver adjunto/ })).toBeVisible();

  // Invitaciones: la pantalla es de otra parte, así que se usan las funciones.
  const dueña = await cliente(correo("ana"));
  for (const [quien, rol] of [
    ["beto", "caregiver"],
    ["caro", "viewer"],
  ] as const) {
    const invitacion = await dueña.rpc("create_invitation", { p_pet_id: petId, p_role: rol });
    const invitada = await cliente(correo(quien));
    const aceptada = await invitada.rpc("accept_invitation", {
      p_token: invitacion.data![0].token,
    });
    expect(aceptada.error).toBeNull();
  }

  // Cuidador: agrega y corrige lo suyo; no toca lo ajeno ni el perfil.
  const beto = await persona(browser, errores);
  await entrar(beto, correo("beto"), "Beto");
  await beto.goto(perfil);
  await expect(beto.getByRole("link", { name: "Editar perfil" })).toHaveCount(0);
  await beto.goto(`${perfil}/editar`);
  await expect(beto).toHaveURL(new RegExp(`${perfil}$`));
  await beto.goto(`${perfil}/peso`);
  await expect(beto.getByRole("link", { name: /Editar/ })).toHaveCount(0);
  await beto.getByLabel("Peso en kilos").fill("13");
  await beto.getByRole("button", { name: "Anotar peso" }).click();
  await expect(beto.getByRole("link", { name: /Editar/ })).toHaveCount(1);
  await beto.getByRole("link", { name: /Editar/ }).click();
  await expect(beto.getByRole("heading", { name: "Editar peso" })).toBeVisible();
  await beto.getByLabel("Peso en kilos").fill("12,9");
  await beto.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(beto.getByRole("list", { name: "Historial de peso" })).toContainText("12.9 kg");

  // Solo lectura: ve todo y no puede cambiar nada.
  const caro = await persona(browser, errores);
  await entrar(caro, correo("caro"), "Caro");
  await caro.goto(perfil);
  await expect(caro.getByText("Tienes acceso de solo lectura")).toBeVisible();
  await expect(caro.getByRole("link", { name: /^Personas/ })).toBeVisible();
  await caro.goto(`${perfil}/peso`);
  await expect(caro.getByRole("region", { name: "Cómo cambia" })).toContainText("Subió 1.9 kg");
  await expect(caro.getByLabel("Peso en kilos")).toHaveCount(0);
  await expect(caro.getByRole("link", { name: /Editar/ })).toHaveCount(0);
  await caro.goto(`${perfil}/salud`);
  await expect(caro.getByRole("heading", { name: "Pollo" })).toBeVisible();
  await expect(caro.getByRole("link", { name: /Agregar|Editar/ })).toHaveCount(0);
  await caro.goto(`${perfil}/salud/nuevo`);
  await expect(caro).toHaveURL(/\/salud$/);
  await caro.goto(`${perfil}/plantillas`);
  await expect(caro).toHaveURL(new RegExp(`${perfil}$`));

  // La dueña archiva y luego borra.
  await ana.goto(`${perfil}/editar`);
  await ana.getByRole("button", { name: "Archivar" }).click();
  await expect(ana.getByRole("button", { name: "Sacar del archivo" })).toBeVisible();
  await ana.getByRole("button", { name: "Borrar a Toby" }).click();
  await ana.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(ana.getByRole("heading", { name: "Aún no hay mascotas" })).toBeVisible();
  const restos = await dueña.storage.from("pets").list(petId);
  expect(restos.data).toEqual([]);

  expect(errores).toEqual([]);
});

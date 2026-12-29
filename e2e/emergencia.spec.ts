import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser, type Page } from "@playwright/test";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_LOCAL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_LOCAL);
const CORREOS = "http://127.0.0.1:54324/api/v1";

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

test("ficha de emergencia con los tres roles", async ({ browser }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  test.setTimeout(90_000);
  const marca = Date.now();
  const correo = (quien: string) => `${quien}-emergencia-${marca}@example.com`;
  const errores: string[] = [];

  const ana = await persona(browser, errores);
  await entrar(ana, correo("ana"), "Ana");
  const dueña = await cliente(correo("ana"));
  const mascota = await dueña.rpc("create_pet", { p_name: "Toby", p_species: "dog" });
  expect(mascota.error).toBeNull();
  const petId = mascota.data as string;
  const perfil = `/mascotas/${petId}`;
  const ficha = `${perfil}/emergencia`;

  // Vacía: la dueña la llena desde el perfil.
  await ana.goto(perfil);
  await ana.getByRole("link", { name: /^Emergencia/ }).click();
  await expect(ana.getByRole("heading", { name: "Aún no hay a quién llamar" })).toBeVisible();
  await expect(ana.getByText("No hay alergias anotadas.")).toBeVisible();
  await ana.getByRole("link", { name: "Agregar teléfonos" }).click();

  // Un error conserva lo escrito y lleva al campo.
  await ana.getByLabel("Nombre del veterinario").fill("Dra. Rojas");
  await ana.getByLabel("Teléfono del veterinario").fill("no sé");
  await ana.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(ana.getByText(/Escribe un solo teléfono/)).toBeVisible();
  await expect(ana.getByLabel("Teléfono del veterinario")).toBeFocused();
  await expect(ana.getByLabel("Nombre del veterinario")).toHaveValue("Dra. Rojas");
  await ana.getByLabel("Teléfono del veterinario").fill("+51 987 654 321");
  await ana.getByLabel("Nombre de la clínica").fill("Clínica Central");
  await ana.getByLabel("Teléfono de la clínica").fill("(01) 555-0100");
  await ana.getByLabel("Dirección de la clínica").fill("Av. Uno 123");
  await ana.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(ana).toHaveURL(new RegExp(`${ficha}$`));
  await expect(ana.getByRole("link", { name: /Llamar al .*Dra\. Rojas/ })).toHaveAttribute(
    "href",
    "tel:+51987654321",
  );

  const alergia = await dueña
    .from("health_records")
    .insert({ pet_id: petId, kind: "allergy", title: "Pollo", note: "Se le hincha la cara" });
  expect(alergia.error).toBeNull();

  for (const [quien, rol] of [
    ["beto", "caregiver"],
    ["caro", "viewer"],
  ] as const) {
    const invitacion = await dueña.rpc("create_invitation", { p_pet_id: petId, p_role: rol });
    const invitada = await cliente(correo(quien));
    const aceptada = await invitada.rpc("accept_invitation", { p_token: invitacion.data![0].token });
    expect(aceptada.error).toBeNull();

    // Cuidador y solo lectura: llaman y ven las alergias, pero no cambian los teléfonos.
    const otra = await persona(browser, errores);
    await entrar(otra, correo(quien), quien);
    await otra.goto(ficha);
    await expect(otra.getByRole("link", { name: /Llamar al .*Clínica Central/ })).toHaveAttribute(
      "href",
      "tel:015550100",
    );
    await expect(otra.getByText("Av. Uno 123")).toBeVisible();
    await expect(otra.getByText("Pollo")).toBeVisible();
    await expect(otra.getByText("Se le hincha la cara")).toBeVisible();
    await expect(otra.getByRole("link", { name: "Editar" })).toHaveCount(0);
    await otra.goto(`${ficha}/editar`);
    await expect(otra).toHaveURL(new RegExp(`${ficha}$`));
  }

  // Borrar los teléfonos deja la ficha vacía otra vez.
  await ana.goto(`${ficha}/editar`);
  for (const campo of [
    "Nombre del veterinario",
    "Teléfono del veterinario",
    "Nombre de la clínica",
    "Teléfono de la clínica",
    "Dirección de la clínica",
  ])
    await ana.getByLabel(campo).fill("");
  await ana.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(ana.getByRole("heading", { name: "Aún no hay a quién llamar" })).toBeVisible();

  expect(errores).toEqual([]);
});

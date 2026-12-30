import { createServerClient } from "@supabase/ssr";
import { readFile } from "node:fs/promises";
import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { hoyEn, sumarDias } from "../src/lib/fechas";
import type { Database } from "../src/lib/supabase/database.types";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_BASE);
const CORREOS = "http://127.0.0.1:54324/api/v1";
const HOY = hoyEn("America/Lima");

test.skip(!LOCAL, "Falta el Supabase local");

/** Crea una cuenta y deja su sesión en las cookies de un navegador nuevo. */
async function persona(browser: Browser, nombre: string, opciones: BrowserContextOptions = {}) {
  const correo = `${crypto.randomUUID()}@example.com`;
  const cookies = new Map<string, string>();
  const supabase = createServerClient<Database>(
    URL_BASE,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
        setAll: (nuevas) => nuevas.forEach(({ name, value }) => cookies.set(name, value)),
      },
    },
  );
  const envio = await supabase.auth.signInWithOtp({ email: correo });
  expect(envio.error).toBeNull();

  let token = "";
  await expect(async () => {
    const lista = await (await fetch(`${CORREOS}/search?query=to:${correo}`)).json();
    const mensaje = await (await fetch(`${CORREOS}/message/${lista.messages[0].ID}`)).json();
    token = /\b\d{6}\b/.exec(mensaje.Text)![0];
  }).toPass({ timeout: 10_000 });

  const { data, error } = await supabase.auth.verifyOtp({ email: correo, token, type: "email" });
  expect(error).toBeNull();
  const id = data.user!.id;
  await supabase.from("profiles").update({ display_name: nombre }).eq("id", id);

  const contexto = await browser.newContext(opciones);
  await contexto.addCookies(
    [...cookies].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })),
  );
  const page = await contexto.newPage();
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return { id, supabase, page, errores };
}

/** Rosa es dueña, Mateo cuida y Lucía solo mira. */
async function familia(browser: Browser) {
  const [rosa, mateo, lucia] = await Promise.all(
    ["Rosa", "Mateo", "Lucía"].map((nombre) => persona(browser, nombre)),
  );
  const { data: toby } = await rosa.supabase.rpc("create_pet", {
    p_name: "Toby",
    p_species: "dog",
    p_collar_color: "mostaza",
  });
  for (const [quien, rol] of [[mateo, "caregiver"], [lucia, "viewer"]] as const) {
    const { data } = await rosa.supabase.rpc("create_invitation", { p_pet_id: toby!, p_role: rol });
    const { error } = await quien.supabase.rpc("accept_invitation", { p_token: data![0].token });
    expect(error).toBeNull();
  }
  return { rosa, mateo, lucia, toby: toby! };
}

const RUTA = "/cuidados/calendario";
const boton = (page: Page) => page.getByRole("button", { name: /^Agregar a mi calendario/ });

async function descargar(page: Page) {
  const [descarga] = await Promise.all([page.waitForEvent("download"), boton(page).click()]);
  expect(descarga.suggestedFilename()).toBe("manada.ics");
  return (await readFile(await descarga.path(), "utf8")).replaceAll("\r\n ", "");
}

test("cada persona lleva a su calendario los cuidados que elige", async ({ browser }) => {
  const { rosa, mateo, lucia, toby } = await familia(browser);
  await rosa.page.goto(RUTA);
  await expect(rosa.page.getByRole("heading", { name: "Anota el primer cuidado" })).toBeVisible();

  const comun = { pet_id: toby, starts_on: HOY, repeat_every: 1, repeat_unit: "day" as const };
  const { data: planes, error } = await rosa.supabase
    .from("care_plans")
    .insert([
      { ...comun, kind: "medication", title: "Pastilla", times: ["08:00", "20:00"], assigned_to: mateo.id },
      { ...comun, kind: "other", title: "Paseo", times: [] },
      { ...comun, kind: "bath", title: "Baño", starts_on: sumarDias(HOY, -2), repeat_from: "completed", times: [] },
      { ...comun, kind: "other", title: "Ya no", times: [] },
    ], { defaultToNull: false })
    .select("id, title");
  expect(error).toBeNull();
  const id = (titulo: string) => planes!.find((p) => p.title === titulo)!.id;
  await rosa.supabase.from("care_plans").update({ active: false }).eq("id", id("Ya no"));

  // Rosa: viene elegido lo que no tiene responsable; lo atrasado no se puede agregar.
  await rosa.page.goto("/ajustes/avisos");
  await rosa.page.getByRole("link", { name: "Al calendario de tu celular" }).click();
  await expect(rosa.page.getByRole("checkbox", { name: "Paseo" })).toBeChecked();
  await expect(rosa.page.getByRole("checkbox", { name: "Pastilla" })).not.toBeChecked();
  await expect(rosa.page.getByRole("checkbox", { name: "Baño" })).toBeDisabled();
  await expect(rosa.page.getByText("Ya no")).toHaveCount(0);
  await rosa.page.getByRole("checkbox", { name: "Paseo" }).uncheck();
  await boton(rosa.page).click();
  await expect(rosa.page.getByText("Elige al menos un cuidado.")).toBeVisible();
  await rosa.page.getByRole("checkbox", { name: "Paseo" }).focus();
  await rosa.page.keyboard.press("Space");
  const deRosa = await descargar(rosa.page);
  expect(deRosa.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(deRosa).toContain("SUMMARY:Paseo · Toby");
  expect(deRosa).toContain("TRIGGER:PT0M");

  // Mateo: desde el cuidado viene solo ese, con un evento por hora. Su enlace abre lo que toca.
  await mateo.page.goto(`/cuidados/${id("Pastilla")}`);
  await mateo.page.getByRole("link", { name: "Agregar a mi calendario" }).click();
  await expect(mateo.page.getByRole("checkbox", { name: "Pastilla" })).toBeChecked();
  await expect(mateo.page.getByRole("checkbox", { name: "Paseo" })).not.toBeChecked();
  const deMateo = await descargar(mateo.page);
  expect(deMateo.match(/SUMMARY:Pastilla · Toby/g)).toHaveLength(2);
  await mateo.page.goto(/URL:(\S+)/.exec(deMateo)![1]);
  await expect(mateo.page).toHaveURL(/\/cuidados\/evento\//);

  // Lucía solo mira, y también puede.
  await lucia.page.goto(RUTA);
  expect(await descargar(lucia.page)).toContain("SUMMARY:Paseo · Toby");

  // Sin ser de la familia, o sin cuenta, el mismo enlace no entrega nada.
  const archivo = `${RUTA}/manada.ics?cuidado=${id("Paseo")}`;
  const extrano = await persona(browser, "Otra");
  const ajena = await extrano.page.request.get(archivo, { maxRedirects: 0 });
  expect([ajena.status(), ajena.headers().location]).toEqual([303, RUTA]);
  const anonimo = await browser.newContext();
  const nadie = await anonimo.request.get(archivo, { maxRedirects: 0 });
  expect(nadie.status()).toBeGreaterThanOrEqual(300);
  expect(nadie.headers().location).toContain("/entrar");

  for (const { errores } of [rosa, mateo, lucia]) expect(errores).toEqual([]);
});

test("en iPhone se abre en Safari y se comparte desde la app instalada", async ({ browser }) => {
  const rosa = await persona(browser, "Rosa", {
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
  });
  const { data: toby } = await rosa.supabase.rpc("create_pet", { p_name: "Toby", p_species: "dog", p_collar_color: "azul" });
  await rosa.supabase
    .from("care_plans")
    .insert({ pet_id: toby!, kind: "other", title: "Paseo", starts_on: HOY, repeat_every: 1, repeat_unit: "day" });

  await rosa.page.goto(RUTA);
  await expect(rosa.page.getByText("Tu iPhone te muestra los cuidados.")).toBeVisible();
  const pedido = rosa.page.waitForRequest(/manada\.ics/);
  await boton(rosa.page).click();
  const url = (await pedido).url();
  expect(url).toContain("ver=1");
  const respuesta = await rosa.page.request.get(url);
  expect(respuesta.headers()["content-disposition"]).toMatch(/^inline/);
  expect(respuesta.headers()["content-type"]).toBe("text/calendar; charset=utf-8");

  await rosa.page.addInitScript(() => {
    Object.assign(window, { compartido: "" });
    Object.defineProperty(navigator, "standalone", { value: true });
    Object.defineProperty(navigator, "canShare", { value: (d: ShareData) => d.files?.[0].type === "text/plain" });
    Object.defineProperty(navigator, "share", {
      value: async (d: ShareData) => Object.assign(window, { compartido: await d.files![0].text() }),
    });
  });
  await rosa.page.goto(RUTA);
  await expect(rosa.page.getByText(/Guardar en Archivos/)).toBeVisible();
  await boton(rosa.page).click();
  await expect
    .poll(() => rosa.page.evaluate(() => (window as unknown as { compartido: string }).compartido))
    .toContain("SUMMARY:Paseo · Toby");
  await expect(rosa.page).toHaveURL(new RegExp(`${RUTA}$`));
});

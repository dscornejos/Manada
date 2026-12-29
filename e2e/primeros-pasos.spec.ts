import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { hoyEn, sumarDias } from "../src/lib/fechas";
import type { Database } from "../src/lib/supabase/database.types";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_BASE);
const CORREOS = "http://127.0.0.1:54324/api/v1";
const HOY = hoyEn("America/Lima");

test.skip(!LOCAL, "Falta el Supabase local");

/** Crea una cuenta y deja su sesión en las cookies de un navegador nuevo. */
async function persona(browser: Browser, nombre: string) {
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
  expect((await supabase.auth.signInWithOtp({ email: correo })).error).toBeNull();
  let token = "";
  await expect(async () => {
    const lista = await (await fetch(`${CORREOS}/search?query=to:${correo}`)).json();
    const mensaje = await (await fetch(`${CORREOS}/message/${lista.messages[0].ID}`)).json();
    token = /\b\d{6}\b/.exec(mensaje.Text)![0];
  }).toPass({ timeout: 10_000 });
  const { data, error } = await supabase.auth.verifyOtp({ email: correo, token, type: "email" });
  expect(error).toBeNull();
  await supabase.from("profiles").update({ display_name: nombre }).eq("id", data.user!.id);

  const contexto = await browser.newContext();
  await contexto.addCookies(
    [...cookies].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })),
  );
  const page = await contexto.newPage();
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return { supabase, page, errores };
}

const guia = (page: Page) => page.getByRole("region", { name: /^Primeros pasos con/ });

test("de crear la mascota a marcar el primer cuidado e invitar", async ({ browser }) => {
  const { page, errores } = await persona(browser, "Rosa");
  await page.goto("/mascotas/nueva");
  await page.getByLabel("Nombre", { exact: true }).fill("Toby");
  await page.getByRole("button", { name: "Agregar mascota" }).click();

  await page.getByRole("link", { name: "Lo hago después" }).click();
  // Quien omite las sugerencias las reencuentra en la guía.
  await page.getByRole("link", { name: "Omitir por ahora" }).click();
  await expect(guia(page)).toContainText("0 de 3 listos");
  await guia(page).getByRole("link", { name: "Elegir cuidados" }).click();
  await page.getByRole("checkbox", { name: "Baño" }).check();
  await page.getByRole("button", { name: "Agregar al calendario" }).click();

  await expect(guia(page)).toContainText("1 de 3 listos");
  await guia(page).getByRole("link", { name: "Ver el primero" }).click();
  await page.getByRole("button", { name: "Ya lo hice" }).click();
  await expect(page.getByRole("button", { name: "Deshacer" }).first()).toBeVisible();

  // En Hoy sigue donde quedó.
  await page.goto("/hoy");
  await expect(guia(page)).toContainText("2 de 3 listos");
  await guia(page).getByRole("link", { name: "Invitar a alguien" }).click();
  const hoja = page.getByRole("dialog", { name: "Invita a cuidar a Toby" });
  await page.evaluate(() => {
    navigator.share = async (datos) => void (document.body.dataset.enviado = datos!.url);
  });
  await hoja.getByRole("button", { name: "Enviar invitación" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-enviado", /\/invitacion\//);
  await hoja.getByRole("button", { name: "Cerrar" }).click();

  await page.getByRole("link", { name: "Volver a Toby" }).click();
  await expect(page.getByRole("heading", { name: "Toby", exact: true })).toBeVisible();
  await expect(guia(page)).toHaveCount(0);
  await page.goto("/hoy");
  await expect(page.getByRole("region", { name: "Toby", exact: true })).toBeVisible();
  await expect(guia(page)).toHaveCount(0);
  expect(errores).toEqual([]);
});

test("solo la ve el dueño, dice qué día toca el primero y se puede ocultar", async ({ browser }) => {
  const [rosa, mateo, lucia] = await Promise.all(
    ["Rosa", "Mateo", "Lucía"].map((nombre) => persona(browser, nombre)),
  );
  const { data: petId } = await rosa.supabase.rpc("create_pet", { p_name: "Misha", p_species: "cat" });
  const plan = await rosa.supabase
    .from("care_plans")
    .insert({ pet_id: petId!, kind: "vaccine", title: "Triple felina", starts_on: sumarDias(HOY, 1) });
  expect(plan.error).toBeNull();
  for (const [quien, rol] of [[mateo, "caregiver"], [lucia, "viewer"]] as const) {
    const { data } = await rosa.supabase.rpc("create_invitation", { p_pet_id: petId!, p_role: rol });
    const { error } = await quien.supabase.rpc("accept_invitation", { p_token: data![0].token });
    expect(error).toBeNull();
  }
  const perfil = `/mascotas/${petId}`;

  for (const { page, errores } of [mateo, lucia]) {
    await page.goto(perfil);
    await expect(page.getByRole("heading", { name: "Misha", exact: true })).toBeVisible();
    await expect(guia(page)).toHaveCount(0);
    await page.goto("/hoy");
    await expect(page.getByRole("region", { name: "Misha", exact: true })).toBeVisible();
    await expect(guia(page)).toHaveCount(0);
    // Pedir la hoja de invitar por la dirección no la abre a quien no es dueño.
    await page.goto(`${perfil}/personas?invitar=1`);
    await expect(page.getByText(/Solo un dueño puede invitar/)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(errores).toEqual([]);
  }

  await rosa.page.goto(perfil);
  await expect(guia(rosa.page)).toContainText("Triple felina toca mañana. Ese día lo marcas en Hoy.");
  await expect(guia(rosa.page)).toContainText("2 de 3 listos");
  await guia(rosa.page).getByRole("button", { name: "Ocultar esta guía" }).press("Enter");
  await expect(guia(rosa.page)).toHaveCount(0);
  await rosa.page.goto("/hoy");
  await expect(rosa.page.getByRole("region", { name: "Misha", exact: true })).toBeVisible();
  await expect(guia(rosa.page)).toHaveCount(0);
  expect(rosa.errores).toEqual([]);
});

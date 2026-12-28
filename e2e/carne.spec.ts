import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { formatFecha, hoyEn, sumarDias } from "../src/lib/fechas";
import type { Database } from "../src/lib/supabase/database.types";

// Necesita el Supabase local (ver AGENTS.md); sin él, se omite.
const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_BASE);
const CORREOS = "http://127.0.0.1:54324/api/v1";
const HOY = hoyEn("America/Lima");

test.skip(!LOCAL, "Falta el Supabase local");

function vigilar(page: Page) {
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return errores;
}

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

  const contexto = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  await contexto.addCookies(
    [...cookies].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })),
  );
  const page = await contexto.newPage();
  return { supabase, page, errores: vigilar(page) };
}

const crear = (page: Page) => page.getByRole("button", { name: "Crear link y QR" });
const desactivar = (page: Page) => page.getByRole("button", { name: "Desactivar link" });
const qr = (page: Page) => page.getByRole("img", { name: "Código QR del carné de Kira" });

test("el carné se abre sin cuenta, solo muestra lo suyo y se puede desactivar", async ({
  page: extrano,
  browser,
}) => {
  const [rosa, mateo, lucia] = await Promise.all(
    ["Rosa", "Mateo", "Lucía"].map((nombre) => persona(browser, nombre)),
  );
  const { data: kira } = await rosa.supabase.rpc("create_pet", { p_name: "Kira", p_species: "dog" });
  for (const [quien, rol] of [[mateo, "caregiver"], [lucia, "viewer"]] as const) {
    const { data } = await rosa.supabase.rpc("create_invitation", { p_pet_id: kira!, p_role: rol });
    expect((await quien.supabase.rpc("accept_invitation", { p_token: data![0].token })).error).toBeNull();
  }
  const guardados = await Promise.all([
    rosa.supabase.from("health_records").insert([
      { pet_id: kira!, kind: "vaccine", title: "Antirrábica", occurred_on: "2026-03-10", note: "Nota privada" },
      { pet_id: kira!, kind: "condition", title: "Epilepsia" },
    ]),
    rosa.supabase.from("care_plans").insert([
      { pet_id: kira!, kind: "deworming", title: "Pastilla", starts_on: HOY, repeat_every: 3, repeat_unit: "month" },
      { pet_id: kira!, kind: "vaccine", title: "Múltiple", starts_on: sumarDias(HOY, 20) },
    ]),
  ]);
  for (const { error } of guardados) expect(error).toBeNull();
  const { data: evento } = await rosa.supabase
    .from("care_events")
    .select("id, plan:care_plans!inner(title)")
    .eq("plan.title", "Pastilla")
    .eq("due_on", HOY)
    .single();
  await rosa.supabase.rpc("complete_care_event", { p_event_id: evento!.id });

  // Antes de crearlo, quien solo mira puede revisarlo, pero no crearlo.
  const ruta = `/mascotas/${kira}/carne`;
  await lucia.page.goto(ruta);
  await expect(lucia.page.getByText("Solo un dueño puede crearlo. Pídele que lo haga.")).toBeVisible();
  await expect(lucia.page.getByText("Antirrábica")).toBeVisible();
  await expect(crear(lucia.page)).toHaveCount(0);

  await rosa.page.goto(`/mascotas/${kira}`);
  await rosa.page.getByRole("link", { name: /^Carné de vacunas/ }).click();
  await crear(rosa.page).click();
  await expect(qr(rosa.page)).toBeVisible();
  await rosa.page.getByRole("button", { name: "Copiar link" }).click();
  await expect(rosa.page.getByText(/^Link copiado/)).toBeVisible();
  const link = await rosa.page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/^http:\/\/localhost:3100\/carne\/[0-9a-f]{64}$/);

  // Sin cuenta: las vacunas y las fechas, nada más.
  const errores = vigilar(extrano);
  await extrano.goto(link);
  await expect(extrano.getByRole("heading", { level: 1, name: "Kira" })).toBeVisible();
  for (const texto of [
    "Antirrábica",
    "10 de marzo de 2026",
    `Desparasitación. Marcada el ${formatFecha(HOY)}`,
    `Vacuna. Toca el ${formatFecha(sumarDias(HOY, 20))}`,
  ]) {
    await expect(extrano.getByText(texto, { exact: true })).toBeVisible();
  }
  const html = await extrano.content();
  for (const privado of ["Nota privada", "Epilepsia", "Rosa", "Mateo", kira!]) {
    expect(html).not.toContain(privado);
  }
  await expect(extrano.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  // El resto de la familia lo muestra, pero no lo desactiva.
  for (const { page } of [mateo, lucia]) {
    await page.goto(ruta);
    await expect(qr(page)).toBeVisible();
    await expect(desactivar(page)).toHaveCount(0);
  }

  await desactivar(rosa.page).click();
  await rosa.page.getByRole("button", { name: "Sí, desactivar" }).click();
  await expect(crear(rosa.page)).toBeVisible();
  await extrano.reload();
  await expect(extrano.getByRole("heading", { name: "Este carné no está disponible" })).toBeVisible();
  await expect(extrano.getByText("Kira")).toHaveCount(0);

  // El link nuevo es otro: el anterior no revive.
  await crear(rosa.page).click();
  await expect(qr(rosa.page)).toBeVisible();
  await extrano.reload();
  await expect(extrano.getByRole("heading", { name: "Este carné no está disponible" })).toBeVisible();

  for (const lista of [errores, rosa.errores, mateo.errores, lucia.errores]) expect(lista).toEqual([]);
});

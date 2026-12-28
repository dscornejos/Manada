import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { hoyEn, sumarDias, sumarPeriodo } from "../src/lib/fechas";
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
  const id = data.user!.id;
  await supabase.from("profiles").update({ display_name: nombre }).eq("id", id);

  const contexto = await browser.newContext();
  await contexto.addCookies(
    [...cookies].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })),
  );
  const page = await contexto.newPage();
  const errores: string[] = [];
  page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  page.on("pageerror", (e) => errores.push(e.message));
  return { id, supabase, page, errores };
}

const hoja = (page: Page) => page.getByRole("dialog", { name: "¿La guardamos en Salud?" });
const marcar = (page: Page, que: string) =>
  page.getByRole("button", { name: `Marcar como hecho: ${que} de Toby` }).click();

test("la última vez decide la próxima fecha de un cuidado sugerido", async ({ browser }) => {
  const { page, supabase, errores } = await persona(browser, "Rosa");
  const { data: toby } = await supabase.rpc("create_pet", { p_name: "Toby", p_species: "dog" });
  await page.goto(`/mascotas/${toby}/plantillas`);

  await page.getByLabel("Vacuna antirrábica", { exact: true }).check();
  const ultima = page.getByLabel("¿Cuándo fue la última vez? (vacuna antirrábica)");
  const proxima = page.getByLabel("Próxima fecha de vacuna antirrábica");
  await expect(proxima).toHaveValue(HOY);

  // Si ya tocaba, propone hoy y lo dice.
  await ultima.fill(sumarDias(HOY, -500));
  await expect(proxima).toHaveValue(HOY);
  await expect(page.getByText(/^Tocaba el .*Te proponemos hoy/)).toBeVisible();

  // Una fecha futura no se guarda.
  await ultima.fill(sumarDias(HOY, 3));
  await page.getByRole("button", { name: "Agregar al calendario" }).click();
  await expect(page.getByText("La última vez no puede ser futura.")).toBeVisible();

  const hace = sumarDias(HOY, -60);
  const toca = sumarPeriodo(hace, 1, "year");
  await ultima.fill(hace);
  await expect(proxima).toHaveValue(toca);

  // Solo si lo pide, esa vacuna queda en Salud y sale en el carné.
  await page.getByLabel("Guardar esta vacuna en Salud").check();
  await page.getByLabel("Qué vacuna le pusieron").fill(" ");
  await page.getByRole("button", { name: "Agregar al calendario" }).click();
  await expect(page.getByText("Escribe de qué se trata.")).toBeVisible();
  await expect(ultima).toHaveValue(hace);
  await page.getByLabel("Qué vacuna le pusieron").fill("Antirrábica");

  // Sin la casilla, la fecha solo sirve para calcular la próxima.
  await page.getByLabel("Revisión de sus vacunas", { exact: true }).check();
  await page.getByLabel("¿Cuándo fue la última vez? (revisión de sus vacunas)").fill(hace);
  await page.getByRole("button", { name: "Agregar al calendario" }).click();
  await expect(page).toHaveURL(new RegExp(`/mascotas/${toby}$`));

  const { data: eventos } = await supabase.from("care_events").select("due_on").order("due_on");
  expect(eventos![0].due_on).toBe(toca);
  const { data: salud } = await supabase.from("health_records").select("title, kind, occurred_on");
  expect(salud).toEqual([{ title: "Antirrábica", kind: "vaccine", occurred_on: hace }]);
  await page.goto(`/mascotas/${toby}/carne`);
  await expect(page.getByText("Antirrábica", { exact: true })).toBeVisible();
  expect(errores).toEqual([]);
});

test("marcar una vacuna la guarda en Salud con su costo, según el rol", async ({ browser }) => {
  const [rosa, mateo, lucia] = await Promise.all(
    ["Rosa", "Mateo", "Lucía"].map((nombre) => persona(browser, nombre)),
  );
  const { data: toby } = await rosa.supabase.rpc("create_pet", { p_name: "Toby", p_species: "dog" });
  for (const [quien, rol] of [[mateo, "caregiver"], [lucia, "viewer"]] as const) {
    const { data } = await rosa.supabase.rpc("create_invitation", { p_pet_id: toby!, p_role: rol });
    expect((await quien.supabase.rpc("accept_invitation", { p_token: data![0].token })).error).toBeNull();
  }
  const { error } = await rosa.supabase.from("care_plans").insert([
    { pet_id: toby!, kind: "vaccine", title: "Antirrábica", starts_on: HOY },
    { pet_id: toby!, kind: "vaccine", title: "Múltiple", starts_on: HOY },
    { pet_id: toby!, kind: "bath", title: "Baño", starts_on: HOY },
  ]);
  expect(error).toBeNull();

  // El cuidador la marca y completa todo en la misma hoja.
  const { page } = mateo;
  await page.goto("/hoy");
  await marcar(page, "Antirrábica");
  await expect(hoja(page)).toBeVisible();
  await expect(hoja(page).getByLabel("Qué vacuna fue")).toHaveValue("Antirrábica");
  await expect(hoja(page).getByLabel("Fecha")).toHaveValue(HOY);
  await hoja(page).getByLabel(/Cuánto costó/).fill("ochenta");
  await hoja(page).getByLabel("Quién pagó").selectOption({ label: "Rosa" });
  await hoja(page).getByRole("button", { name: "Guardar" }).click();
  await expect(hoja(page).getByText(/^Escribe un monto mayor que cero/)).toBeVisible();
  await expect(hoja(page).getByLabel(/Cuánto costó/)).toHaveValue("ochenta");
  await hoja(page).getByLabel(/Cuánto costó/).fill("80,50");
  await hoja(page).getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/^Guardada en Salud, con S\/\s?80[.,]50 en Gastos\.$/)).toBeVisible();
  await expect(hoja(page)).toHaveCount(0);

  const { data: salud } = await rosa.supabase.from("health_records").select("title, kind, occurred_on, created_by");
  expect(salud).toEqual([{ title: "Antirrábica", kind: "vaccine", occurred_on: HOY, created_by: mateo.id }]);
  const { data: gastos } = await rosa.supabase
    .from("expenses")
    .select("amount, category, spent_on, paid_by, note, care_event_id");
  expect(gastos).toEqual([
    {
      amount: 80.5,
      category: "vet",
      spent_on: HOY,
      paid_by: rosa.id,
      note: "Antirrábica",
      care_event_id: expect.any(String),
    },
  ]);

  // Lo que no es vacuna se marca sin preguntar nada.
  await marcar(page, "Baño");
  await expect(page.getByText("Marcado como hecho.")).toBeVisible();
  await expect(hoja(page)).toHaveCount(0);

  // "Ahora no" la deja para después, desde la pantalla del cuidado.
  await rosa.page.goto("/hoy");
  await marcar(rosa.page, "Múltiple");
  await hoja(rosa.page).getByRole("button", { name: "Ahora no" }).click();
  await expect(hoja(rosa.page)).toHaveCount(0);
  const { data: multiple } = await rosa.supabase
    .from("care_events")
    .select("id, plan:care_plans!inner(title)")
    .eq("plan.title", "Múltiple")
    .single();
  const suPantalla = `/cuidados/evento/${multiple!.id}`;
  const despues = (p: Page) => p.getByRole("button", { name: "Guardar en Salud y anotar costo" });

  await lucia.page.goto(suPantalla);
  await expect(lucia.page.getByRole("heading", { level: 1, name: "Múltiple" })).toBeVisible();
  await expect(despues(lucia.page)).toHaveCount(0);

  await rosa.page.goto(suPantalla);
  await despues(rosa.page).click();
  await hoja(rosa.page).getByRole("button", { name: "Guardar" }).click();
  await expect(rosa.page.getByText("Guardada en Salud.")).toBeVisible();
  await expect(despues(rosa.page)).toHaveCount(0);
  await rosa.page.goto(`/mascotas/${toby}/salud`);
  await expect(rosa.page.getByRole("heading", { name: "Múltiple" })).toBeVisible();
  await expect(rosa.page.getByRole("heading", { name: "Antirrábica" })).toBeVisible();

  for (const { errores } of [rosa, mateo, lucia]) expect(errores).toEqual([]);
});

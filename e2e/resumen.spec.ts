import { readFile } from "node:fs/promises";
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

const boton = (page: Page) => page.getByRole("button", { name: "Guardar o enviar PDF" });

test("la familia ve el resumen y lo guarda en PDF; nadie más", async ({ browser, request }) => {
  const [rosa, mateo, lucia, extrano] = await Promise.all(
    ["Rosa", "Mateo", "Lucía", "Extraño"].map((nombre) => persona(browser, nombre)),
  );
  const { data: kira } = await rosa.supabase.rpc("create_pet", { p_name: "Kira", p_species: "dog" });
  for (const [quien, rol] of [[mateo, "caregiver"], [lucia, "viewer"]] as const) {
    const { data } = await rosa.supabase.rpc("create_invitation", { p_pet_id: kira!, p_role: rol });
    expect((await quien.supabase.rpc("accept_invitation", { p_token: data![0].token })).error).toBeNull();
  }
  const ruta = `/mascotas/${kira}/resumen`;

  await lucia.page.goto(ruta);
  await expect(lucia.page.getByRole("heading", { name: "Todavía no hay qué resumir" })).toBeVisible();
  await expect(boton(lucia.page)).toHaveCount(0);

  const guardados = await Promise.all([
    rosa.supabase.from("health_records").insert([
      { pet_id: kira!, kind: "allergy", title: "Pollo", note: "Le salen ronchas" },
      { pet_id: kira!, kind: "vaccine", title: "Antirrábica", occurred_on: "2026-03-10" },
      { pet_id: kira!, kind: "visit", title: "Control anual", occurred_on: "2026-05-02" },
    ]),
    rosa.supabase.from("weights").insert({ pet_id: kira!, weighed_on: "2026-05-02", kg: 24.5 }),
    rosa.supabase.from("care_plans").insert([
      { pet_id: kira!, kind: "medication", title: "Fenobarbital", note: "Media pastilla", starts_on: sumarDias(HOY, -3), repeat_every: 1, repeat_unit: "day", times: ["08:00"] },
      { pet_id: kira!, kind: "bath", title: "Baño mensual", note: null, starts_on: HOY, repeat_every: 1, repeat_unit: "month", times: [] },
    ]),
  ]);
  for (const { error } of guardados) expect(error).toBeNull();
  const { data: evento } = await rosa.supabase
    .from("care_events")
    .select("id, plan:care_plans!inner(title)")
    .eq("plan.title", "Fenobarbital")
    .eq("due_on", HOY)
    .single();
  await rosa.supabase.rpc("complete_care_event", { p_event_id: evento!.id });

  await rosa.page.goto(`/mascotas/${kira}`);
  await rosa.page.getByRole("link", { name: /^Resumen para el veterinario/ }).click();
  await expect(rosa.page.getByRole("heading", { level: 1, name: "Resumen para el veterinario" })).toBeVisible();

  for (const { page } of [rosa, mateo, lucia]) {
    await page.goto(ruta);
    await expect(page.getByRole("region", { name: "Alergias" })).toContainText("Le salen ronchas");
    const toma = page.getByRole("region", { name: "Medicinas que toma" });
    await expect(toma).toContainText("Media pastilla");
    await expect(toma).toContainText("Última dosis marcada");
    await expect(page.getByRole("region", { name: "Últimas consultas" })).toContainText("Control anual");
    await expect(page.getByText("24.5 kg")).toBeVisible();
    await expect(page.getByText("Baño mensual")).toHaveCount(0);

    const descarga = page.waitForEvent("download");
    await boton(page).click();
    const archivo = await descarga;
    expect(archivo.suggestedFilename()).toBe("Resumen de Kira.pdf");
    expect((await readFile(await archivo.path())).subarray(0, 5).toString()).toBe("%PDF-");
  }
  await expect(lucia.page.getByText("¿Falta algo?")).toHaveCount(0);

  // Sin sesión lleva a la entrada; con otra cuenta, la mascota no existe.
  const sinSesion = await request.get(`${ruta}/pdf`);
  expect(sinSesion.headers()["content-type"]).not.toContain("pdf");
  const ajeno = await extrano.page.request.get(`${ruta}/pdf`);
  expect(ajeno.status()).toBe(404);

  // Si falla, lo dice y se puede reintentar.
  await rosa.page.route("**/resumen/pdf", (r) => r.abort());
  await boton(rosa.page).click();
  await expect(rosa.page.getByText(/^No pudimos crear el PDF/)).toBeVisible();
  await expect(boton(rosa.page)).toBeEnabled();

  for (const { errores } of [mateo, lucia]) expect(errores).toEqual([]);
});

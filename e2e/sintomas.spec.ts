import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser } from "@playwright/test";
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

test("anotar un síntoma, que se entere la familia y ver si se repite", async ({ browser }) => {
  test.setTimeout(90_000);
  const [ana, beto, caro] = await Promise.all([
    persona(browser, "Ana"),
    persona(browser, "Beto"),
    persona(browser, "Caro"),
  ]);
  const { data: petId } = await ana.supabase.rpc("create_pet", { p_name: "Luna", p_species: "dog" });
  for (const [quien, rol] of [
    [beto, "caregiver"],
    [caro, "viewer"],
  ] as const) {
    const { data } = await ana.supabase.rpc("create_invitation", { p_pet_id: petId!, p_role: rol });
    const aceptada = await quien.supabase.rpc("accept_invitation", { p_token: data![0].token });
    expect(aceptada.error).toBeNull();
  }
  // Otra mascota de Ana: al anotar desde el botón central hay que elegir.
  await ana.supabase.rpc("create_pet", { p_name: "Coco", p_species: "cat" });
  const bitacora = `/mascotas/${petId}/sintomas`;

  // La dueña empieza desde el botón central. Un error conserva lo escrito.
  await ana.page.goto("/hoy");
  await expect(ana.page.getByRole("heading", { name: "Síntomas recientes" })).toHaveCount(0);
  await ana.page.getByRole("button", { name: "Anotar", exact: true }).click();
  await ana.page.getByRole("link", { name: /^Un síntoma/ }).click();
  await ana.page.getByLabel("Nota (opcional)").fill("Con espuma");
  await ana.page.getByRole("button", { name: "Anotar síntoma" }).click();
  await expect(ana.page.getByText("Elige una mascota.")).toBeVisible();
  await ana.page.getByRole("radio", { name: "Luna" }).check();
  await ana.page.getByRole("button", { name: "Anotar síntoma" }).click();
  await expect(ana.page.getByText("Elige qué pasó.")).toBeVisible();
  await expect(ana.page.getByLabel("Nota (opcional)")).toHaveValue("Con espuma");
  await ana.page.getByRole("radio", { name: "Vomitó" }).check();
  await ana.page.getByLabel("Foto (opcional)").setInputFiles("public/icons/icon-192.png");
  await ana.page.getByRole("button", { name: "Anotar síntoma" }).click();
  await expect(ana.page).toHaveURL(new RegExp(`${bitacora}$`));
  await expect(ana.page.getByRole("img", { name: /^Foto de Vomitó, hoy/ })).toBeVisible();
  await expect(ana.page.getByText("Con espuma")).toBeVisible();

  // "Atrás" no vuelve al formulario ya enviado. En Hoy, la mascota con novedades va primero.
  await ana.page.goBack();
  await expect(ana.page).toHaveURL(/\/hoy$/);
  await ana.page.reload();
  await expect(ana.page.getByRole("heading", { name: /^(Luna|Coco)$/ })).toHaveText(["Luna", "Coco"]);

  // El cuidador se entera en Hoy y anota que ya había pasado. Al cambiar el día se vacía la hora.
  await beto.page.goto("/hoy");
  const aviso = beto.page.getByRole("link", { name: /^Luna vomitó/ });
  await expect(aviso).toContainText("Lo anotó Ana");
  await aviso.click();
  await expect(beto.page.getByRole("link", { name: /^Editar/ })).toHaveCount(0);
  await beto.page.getByRole("link", { name: "Anotar", exact: true }).click();
  await beto.page.getByRole("radio", { name: "Vomitó" }).check();
  await expect(beto.page.getByLabel("Hora (opcional)")).not.toHaveValue("");
  await beto.page.getByLabel("Fecha").fill(sumarDias(HOY, 1));
  await expect(beto.page.getByLabel("Hora (opcional)")).toHaveValue("");
  await beto.page.getByRole("button", { name: "Anotar síntoma" }).click();
  await expect(beto.page.getByText("La fecha no puede ser futura.")).toBeVisible();
  await beto.page.getByLabel("Fecha").fill(sumarDias(HOY, -5));
  await beto.page.getByRole("button", { name: "Anotar síntoma" }).click();
  await expect(beto.page.getByText("2 veces, la última hoy")).toBeVisible();

  // Corrige lo suyo, y solo lo suyo.
  await beto.page.getByRole("link", { name: "Editar Vomitó" }).click();
  await beto.page.getByRole("radio", { name: "Otra cosa" }).check();
  await beto.page.getByLabel("Cuéntalo en pocas palabras").fill("Estornudos");
  await beto.page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(beto.page.getByRole("heading", { name: "Estornudos" })).toBeVisible();
  const { data: deAna } = await ana.supabase.from("symptoms").select("id").eq("kind", "vomit").single();
  await beto.page.goto(`${bitacora}/${deAna!.id}`);
  await expect(beto.page).toHaveURL(new RegExp(`${bitacora}$`));

  // Solo lectura: ve todo y no cambia nada.
  await caro.page.goto("/hoy");
  await caro.page.getByRole("link", { name: /^Luna vomitó/ }).click();
  await expect(caro.page.getByRole("heading", { name: "Estornudos" })).toBeVisible();
  await expect(caro.page.getByRole("link", { name: /^(Anotar|Editar)/ })).toHaveCount(0);
  await caro.page.goto(`/mascotas/${petId}/resumen`);
  await expect(caro.page.getByText("Vomitó: 1 vez")).toBeVisible();
  await caro.page.goto(`/sintomas/nuevo?mascota=${petId}`);
  await expect(caro.page).toHaveURL(/\/hoy$/);

  // La dueña borra el suyo y se va también la foto.
  await ana.page.goto(`${bitacora}/${deAna!.id}`);
  await ana.page.getByRole("button", { name: "Borrar síntoma" }).click();
  await ana.page.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(ana.page).toHaveURL(new RegExp(`${bitacora}$`));
  await expect(ana.page.getByRole("heading", { name: "Vomitó" })).toHaveCount(0);
  await expect
    .poll(async () => (await ana.supabase.storage.from("pets").list(petId!)).data)
    .toEqual([]);

  for (const { errores } of [ana, beto, caro]) expect(errores).toEqual([]);
});

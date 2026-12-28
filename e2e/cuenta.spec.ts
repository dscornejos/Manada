import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser } from "@playwright/test";

// Las que crean cuentas necesitan el Supabase local (ver AGENTS.md); sin él, se omiten.
const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_SUPABASE);
const CORREOS = "http://127.0.0.1:54324/api/v1";
let serie = 0;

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
  const email = `${nombre.toLowerCase()}-${Date.now()}-${process.pid}-${serie++}@example.com`;
  expect((await supabase.auth.signInWithOtp({ email })).error).toBeNull();
  let token = "";
  await expect(async () => {
    const lista = await fetch(`${CORREOS}/search?query=to:${email}`);
    const { messages } = await lista.json();
    const mensaje = await fetch(`${CORREOS}/message/${messages[0].ID}`);
    token = /\b\d{6}\b/.exec((await mensaje.json()).Text)![0];
  }).toPass({ timeout: 10_000 });
  const sesion = await supabase.auth.verifyOtp({ email, token, type: "email" });
  expect(sesion.error).toBeNull();
  await supabase.from("profiles").update({ display_name: nombre }).eq("id", sesion.data.user!.id);

  const contexto = await browser.newContext();
  await contexto.addCookies(
    [...galletas].map(([name, value]) => ({ name, value, domain: "localhost", path: "/" })),
  );
  return { page: await contexto.newPage(), supabase, id: sesion.data.user!.id };
}

test("la privacidad se lee sin cuenta, desde el ingreso", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByRole("link", { name: /privacidad/i }).click();
  await expect(page.getByRole("heading", { name: "Tu privacidad en Manada" })).toBeVisible();
});

test("borrar la cuenta se lleva lo propio y deja lo compartido", async ({ browser }) => {
  test.skip(!LOCAL, "Falta el Supabase local");
  const [ana, beto] = await Promise.all([persona(browser, "Ana"), persona(browser, "Beto")]);
  const crear = async (nombre: string) =>
    (await ana.supabase.rpc("create_pet", { p_name: nombre, p_species: "dog" })).data as string;
  const [sola, luna] = [await crear("Sola"), await crear("Luna")];

  // Una foto real: la base no deja borrar la cuenta si queda alguna sin borrar.
  const ruta = `${sola}/${crypto.randomUUID()}.jpg`;
  const subida = await ana.supabase.storage
    .from("pets")
    .upload(ruta, new Blob(["foto"], { type: "image/jpeg" }), { contentType: "image/jpeg" });
  expect(subida.error).toBeNull();

  const invitacion = await ana.supabase.rpc("create_invitation", { p_pet_id: luna, p_role: "caregiver" });
  await beto.supabase.rpc("accept_invitation", { p_token: invitacion.data[0].token });
  const gasto = { pet_id: luna, amount: 50, category: "vet", spent_on: "2026-12-01", paid_by: ana.id };
  expect((await ana.supabase.from("expenses").insert(gasto)).error).toBeNull();

  const errores: string[] = [];
  ana.page.on("console", (m) => m.type() === "error" && errores.push(m.text()));

  // Única dueña de una mascota compartida: primero nombra a otra persona.
  await ana.page.goto("/ajustes");
  await ana.page.getByRole("link", { name: "Borrar tu cuenta" }).click();
  await expect(ana.page.getByRole("link", { name: "Elegir dueño para Luna" })).toBeVisible();
  await expect(ana.page.getByRole("button", { name: "Borrar mi cuenta" })).toHaveCount(0);
  await ana.supabase.from("pet_members").update({ role: "owner" }).eq("pet_id", luna).eq("user_id", beto.id);

  await ana.page.reload();
  await expect(ana.page.getByText(/Se borra todo lo de Sola/)).toBeVisible();
  await expect(ana.page.getByText(/Luna sigue con las demás personas/)).toBeVisible();
  await ana.page.getByRole("button", { name: "Borrar mi cuenta" }).press("Enter");
  await ana.page.getByLabel("Escribe BORRAR para confirmar").fill("no");
  await ana.page.getByRole("button", { name: "Sí, borrar mi cuenta" }).click();
  await expect(ana.page.getByText("Escribe BORRAR para confirmar.")).toBeVisible();
  await expect(ana.page.getByLabel("Escribe BORRAR para confirmar")).toHaveValue("no");
  await ana.page.getByLabel("Escribe BORRAR para confirmar").fill("borrar");
  await ana.page.getByLabel("Escribe BORRAR para confirmar").press("Enter");
  await expect(ana.page.getByRole("heading", { name: "Borramos tu cuenta" })).toBeVisible();
  expect(errores).toEqual([]);

  // Ya no hay sesión ni cuenta.
  await ana.page.goto("/hoy");
  await expect(ana.page).toHaveURL(/\/entrar/);
  expect((await ana.supabase.auth.getUser()).error).not.toBeNull();

  // Beto conserva a Luna y el gasto, ahora de un exmiembro.
  const { data } = await beto.supabase.from("expenses").select("amount, paid_by").eq("pet_id", luna);
  expect(data).toEqual([{ amount: 50, paid_by: null }]);
  await beto.page.goto(`/mascotas/${luna}/personas`);
  await expect(beto.page.getByText("Beto (tú)")).toBeVisible();
  // Exacto: "manada" también contiene "ana".
  await expect(beto.page.getByText("Ana", { exact: true })).toHaveCount(0);
});

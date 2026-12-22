import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { expect, test, type APIRequestContext, type Browser } from "@playwright/test";
import { hoyEn } from "../src/lib/fechas";
import type { Database } from "../src/lib/supabase/database.types";

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_SECRETA = process.env.SUPABASE_SECRET_KEY ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):54321/.test(URL_BASE) && CLAVE_SECRETA !== "";
const CORREOS = "http://127.0.0.1:54324/api/v1";

const enviar = (request: APIRequestContext, secreto = process.env.RECORDATORIOS_SECRETO) =>
  request.post("/api/recordatorios", { headers: { Authorization: `Bearer ${secreto}` } });

/** Los correos que recibió alguien, sin contar los códigos para entrar. */
async function recordatoriosDe(correo: string): Promise<{ Subject: string; Text: string }[]> {
  const lista = await (await fetch(`${CORREOS}/search?query=to:${correo}`)).json();
  const mensajes = lista.messages.filter((m: { Subject: string }) => !m.Subject.startsWith("Tu código"));
  return Promise.all(
    mensajes.map(async (m: { ID: string }) => (await fetch(`${CORREOS}/message/${m.ID}`)).json()),
  );
}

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
  await supabase.auth.signInWithOtp({ email: correo });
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
  return { id, correo, supabase, page: await contexto.newPage() };
}

test("sin el secreto no se envía nada", async ({ request }) => {
  expect((await request.post("/api/recordatorios")).status()).toBe(401);
  expect((await enviar(request, "otro-secreto-cualquiera")).status()).toBe(401);
  expect((await request.get("/api/recordatorios")).status()).toBe(405);
});

test("el recordatorio llega una vez a quien cuida y abre el cuidado", async ({ browser, request }) => {
  test.skip(!LOCAL, "Falta el Supabase local o su clave secreta");
  const [rosa, mateo, lucia] = await Promise.all(
    ["Rosa", "Mateo", "Lucía"].map((nombre) => persona(browser, nombre)),
  );
  const { data: toby } = await rosa.supabase.rpc("create_pet", { p_name: "Toby", p_species: "dog" });
  for (const [quien, rol] of [[mateo, "caregiver"], [lucia, "viewer"]] as const) {
    const { data } = await rosa.supabase.rpc("create_invitation", { p_pet_id: toby!, p_role: rol });
    await quien.supabase.rpc("accept_invitation", { p_token: data![0].token });
  }
  // Rosa tiene un dispositivo que no se puede usar: su aviso debe pasar al correo.
  await rosa.supabase.rpc("register_push_subscription", {
    p_endpoint: `https://push.example/${crypto.randomUUID()}`,
    p_p256dh: "clave",
    p_auth_key: "secreto",
  });

  // Un cuidado de hace un minuto, creado ayer.
  const hace = new Date(Date.now() - 60_000);
  const hora = hace.toLocaleTimeString("en-GB", { timeZone: "America/Lima" }).slice(0, 5);
  const { error } = await rosa.supabase.from("care_plans").insert({
    pet_id: toby!,
    kind: "medication",
    title: "Pastilla",
    starts_on: hoyEn("America/Lima", hace),
    times: [hora],
  });
  expect(error).toBeNull();
  const admin = createClient<Database>(URL_BASE, CLAVE_SECRETA, { auth: { persistSession: false } });
  const ayer = { created_at: new Date(Date.now() - 86_400_000).toISOString() };
  await admin.from("care_events").update(ayer).eq("pet_id", toby!);
  await admin.from("pet_members").update(ayer).eq("pet_id", toby!);

  // Dos envíos a la vez y otro después: cada persona recibe uno solo.
  const respuestas = await Promise.all([enviar(request), enviar(request)]);
  expect(respuestas.map((r) => r.status())).toEqual([200, 200]);
  expect((await enviar(request)).status()).toBe(200);

  await expect.poll(async () => (await recordatoriosDe(rosa.correo)).length).toBe(1);
  await expect.poll(async () => (await recordatoriosDe(mateo.correo)).length).toBe(1);
  expect(await recordatoriosDe(lucia.correo)).toEqual([]);

  const [correo] = await recordatoriosDe(mateo.correo);
  expect(correo.Subject).toBe("Toby: Pastilla");
  const enlace = /http:\/\/localhost:3100\/cuidados\/evento\/\S+/.exec(correo.Text)![0];
  await mateo.page.goto(enlace);
  await expect(mateo.page.getByRole("heading", { level: 1, name: "Pastilla" })).toBeVisible();
  await expect(mateo.page.getByRole("button", { name: /hecho/i }).first()).toBeVisible();

  const { data: envios } = await admin
    .from("reminder_deliveries")
    .select("channel, status, error")
    .eq("user_id", rosa.id)
    .order("channel");
  expect(envios).toEqual([
    { channel: "push", status: "failed", error: "servicio de push desconocido" },
    { channel: "email", status: "sent", error: null },
  ]);

  await rosa.page.goto("/ajustes/avisos");
  await expect(rosa.page.getByText("te escribimos a tu correo")).toBeVisible();
});

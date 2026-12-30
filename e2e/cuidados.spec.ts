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

const marcar = (page: Page, que: string) =>
  page.getByRole("button", { name: `Marcar como hecho: ${que} de Toby` });

test("crear un cuidado, marcarlo entre varias personas y deshacerlo", async ({ browser }) => {
  const { rosa, mateo, lucia } = await familia(browser);

  await rosa.page.goto("/hoy");
  await rosa.page.getByRole("button", { name: "Agregar para Toby" }).click();
  await rosa.page.getByRole("link", { name: "Medicina" }).click();
  await expect(rosa.page.getByLabel("Tipo de cuidado")).toHaveValue("medication");
  await expect(rosa.page.getByLabel("Qué hay que hacer")).toHaveValue("Medicina");
  await rosa.page.getByLabel("Qué hay que hacer").fill("");
  await rosa.page.getByLabel("Sí, se repite").check();
  await rosa.page.getByLabel("Cada", { exact: true }).fill("0");
  await rosa.page.getByLabel("Unidad").selectOption("day");
  await rosa.page.getByLabel("Hora", { exact: true }).fill("08:00");
  await rosa.page.getByLabel("Quién se encarga").selectOption({ label: "Mateo" });
  await rosa.page.getByRole("button", { name: "Crear cuidado" }).click();

  // Un error conserva lo escrito y lleva el foco al primer campo por corregir.
  await expect(rosa.page.getByText("Escribe qué hay que hacer.")).toBeVisible();
  await expect(rosa.page.getByLabel("Qué hay que hacer")).toBeFocused();
  await expect(rosa.page.getByLabel("Tipo de cuidado")).toHaveValue("medication");
  await expect(rosa.page.getByLabel("Unidad")).toHaveValue("day");
  await expect(rosa.page.getByLabel("Quién se encarga")).toHaveValue(mateo.id);

  await rosa.page.getByLabel("Qué hay que hacer").fill("Pastilla");
  await rosa.page.getByLabel("Cada", { exact: true }).fill("1");
  await rosa.page.getByRole("button", { name: "Crear cuidado" }).click();
  // Vuelve al calendario, en el día del cuidado.
  await expect(rosa.page).toHaveURL(new RegExp(`/hoy\\?dia=${HOY}$`));
  await rosa.page.getByRole("region", { name: "Toby" }).getByRole("link", { name: "Pastilla" }).first().click();
  await rosa.page.getByRole("link", { name: "Ver todas las fechas y el historial" }).click();
  await expect(rosa.page.getByRole("heading", { level: 1, name: "Pastilla" })).toBeVisible();
  await expect(rosa.page.getByText("Cada día a las 8:00 a. m.")).toBeVisible();

  // Rosa y Lucía ven a quién le toca; Lucía no puede marcar ni crear.
  await rosa.page.goto("/hoy");
  await expect(rosa.page.getByText("Le toca a Mateo a las 8:00 a. m.").first()).toBeVisible();
  await lucia.page.goto("/hoy");
  await expect(lucia.page.getByRole("link", { name: "Pastilla" }).first()).toBeVisible();
  await expect(lucia.page.getByRole("button", { name: /Marcar/ })).toHaveCount(0);
  await expect(lucia.page.getByRole("button", { name: /Agregar/ })).toHaveCount(0);
  await lucia.page.goto("/cuidados/nuevo");
  await expect(lucia.page).toHaveURL(/\/hoy$/);

  // Mateo lo marca. Rosa, con la pantalla vieja, se entera de quién fue.
  await mateo.page.goto("/hoy");
  await expect(mateo.page.getByText("Te toca a ti a las 8:00 a. m.").first()).toBeVisible();
  await marcar(mateo.page, "Pastilla").first().click();
  await expect(mateo.page.getByText("Marcado como hecho.")).toBeVisible();
  await expect(mateo.page.getByText(/^Lo hiciste tú a las?/)).toBeVisible();
  await marcar(rosa.page, "Pastilla").first().click();
  await expect(rosa.page.getByText(/^Ya estaba marcado\. Lo hizo Mateo/)).toBeVisible();

  await mateo.page.getByRole("button", { name: "Hecho. Deshacer: Pastilla de Toby" }).click();
  await expect(mateo.page.getByText("Volvió a quedar pendiente.")).toBeVisible();

  // Quien se equivoca lo deshace desde el mismo aviso.
  await marcar(mateo.page, "Pastilla").first().click();
  await mateo.page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(mateo.page.getByText("1 cuidado volvió a quedar pendiente.")).toBeVisible();
  await expect(marcar(mateo.page, "Pastilla").first()).toBeVisible();

  for (const { errores } of [rosa, mateo, lucia]) expect(errores).toEqual([]);
});

test("lo atrasado, omitir, el responsable de una vez y el calendario", async ({ browser }) => {
  const { rosa, mateo, lucia, toby } = await familia(browser);
  const { data: bano } = await rosa.supabase
    .from("care_plans")
    .insert({
      pet_id: toby,
      kind: "bath",
      title: "Baño",
      starts_on: sumarDias(HOY, -2),
      repeat_every: 15,
      repeat_unit: "day",
      repeat_from: "completed",
    })
    .select("id")
    .single();

  await mateo.page.goto("/hoy");
  const deToby = mateo.page.getByRole("region", { name: "Toby" });
  await expect(deToby.getByRole("heading", { name: "Atrasado" })).toBeVisible();
  await deToby.getByRole("link", { name: "Baño" }).click();
  await mateo.page.getByLabel("Quién se encarga esta vez").selectOption({ label: "Mateo" });
  await expect(mateo.page.getByText("Te toca a ti", { exact: true })).toBeVisible();
  await mateo.page.getByLabel("Nota de esta vez").fill("Se escondió");
  await mateo.page.getByRole("button", { name: "Omitir esta vez" }).click();
  await expect(mateo.page.getByText(/^Lo omitiste tú/)).toBeVisible();
  await expect(mateo.page.getByText("Se escondió")).toBeVisible();

  // Omitir cuenta desde la fecha programada; deshacer lo deja como estaba.
  await rosa.page.goto(`/calendario?mes=${sumarDias(HOY, 13).slice(0, 7)}&dia=${sumarDias(HOY, 13)}`);
  await expect(rosa.page.getByRole("link", { name: "Baño" })).toBeVisible();
  await rosa.page.getByLabel("Persona").selectOption({ label: "Mateo" });
  await expect(rosa.page.getByText("Nada con este filtro.")).toBeVisible();

  await mateo.page.getByRole("button", { name: "Deshacer" }).click();
  await mateo.page.goto("/hoy");
  await marcar(mateo.page, "Baño").click();
  await expect(mateo.page.getByRole("heading", { name: "Atrasado" })).toHaveCount(0);
  await expect(mateo.page.getByText(/^Tocaba el .+\. Lo hiciste tú a las?/)).toBeVisible();

  // Terminar es de dueños y cuidadores; borrar, solo de dueños; Lucía solo mira.
  await lucia.page.goto(`/cuidados/${bano!.id}`);
  await expect(lucia.page.getByRole("heading", { name: "Historial" })).toBeVisible();
  await expect(lucia.page.getByRole("link", { name: "Editar" })).toHaveCount(0);
  await mateo.page.goto(`/cuidados/${bano!.id}`);
  await expect(mateo.page.getByRole("button", { name: "Borrar" })).toHaveCount(0);
  await mateo.page.getByRole("button", { name: "Terminar" }).click();
  await mateo.page.getByRole("button", { name: "Terminar cuidado" }).click();
  await expect(mateo.page.getByText("Este cuidado está terminado.")).toBeVisible();

  await rosa.page.goto(`/cuidados/${bano!.id}`);
  await rosa.page.getByRole("button", { name: "Borrar" }).click();
  await rosa.page.getByRole("button", { name: "Borrar con su historial" }).click();
  await expect(rosa.page).toHaveURL(/\/cuidados$/);
  await expect(rosa.page.getByRole("heading", { name: "Anota el primer cuidado" })).toBeVisible();

  for (const { errores } of [rosa, mateo, lucia]) expect(errores).toEqual([]);
});

test("marcar varios atrasados juntos, confirmar lo de salud y deshacer", async ({ browser }) => {
  const { rosa, mateo, lucia, toby } = await familia(browser);
  for (const [kind, title, dias, times] of [
    ["other", "Paseo", -3, ["07:00", "13:00", "19:00"]],
    ["bath", "Baño", -2, []],
    ["medication", "Pastilla", -2, ["08:00", "20:00"]],
    ["vaccine", "Rabia", -4, []],
  ] as const) {
    const { error } = await rosa.supabase
      .from("care_plans")
      .insert({ pet_id: toby, kind, title, starts_on: sumarDias(HOY, dias), times: [...times] });
    expect(error).toBeNull();
  }
  const estados = async () => {
    const { data } = await rosa.supabase.from("care_events").select("status, plan:care_plans!inner(title)");
    return data!.map((e) => `${e.plan.title} ${e.status}`).sort();
  };
  const alInicio = await estados();
  const abrir = (page: Page) => page.getByRole("button", { name: "Marcar varios a la vez de Toby" }).click();

  // Quien solo mira no lo ve.
  await lucia.page.goto("/hoy");
  await expect(lucia.page.getByRole("heading", { name: "Atrasado" })).toBeVisible();
  await expect(lucia.page.getByRole("button", { name: /Marcar varios/ })).toHaveCount(0);

  // Nada viene elegido; las vacunas no están y "todo" deja fuera lo de salud.
  await rosa.page.goto("/hoy");
  await mateo.page.goto("/hoy");
  await abrir(mateo.page);
  const hoja = mateo.page.getByRole("dialog");
  await expect(hoja.getByRole("checkbox")).toHaveCount(6);
  await expect(hoja.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(hoja.getByText("Rabia")).toHaveCount(0);
  await expect(hoja.getByText(/^Las vacunas se marcan una por una/)).toBeVisible();
  await hoja.getByRole("button", { name: "Marcar como hechos" }).click();
  await expect(hoja.getByText("Elige al menos un cuidado.")).toBeVisible();
  await hoja.getByRole("button", { name: "Elegir todo lo que no es de salud" }).click();
  await expect(hoja.getByRole("checkbox", { checked: true })).toHaveCount(4);

  // Una medicina pide confirmar; al volver, lo elegido sigue ahí.
  await hoja.getByRole("group", { name: "Pastilla" }).getByRole("checkbox").first().check();
  await hoja.getByRole("button", { name: "Marcar como hechos (5)" }).click();
  await expect(mateo.page.getByRole("heading", { name: "¿Seguro que se hicieron?" })).toBeVisible();
  await expect(hoja.getByText(/^Vas a marcar como hecho: Pastilla\./)).toBeVisible();
  await hoja.getByRole("button", { name: "Volver a revisar" }).click();
  await expect(hoja.getByRole("checkbox", { checked: true })).toHaveCount(5);
  await expect(hoja.getByRole("button", { name: "Marcar como hechos (5)" })).toBeFocused();
  expect(await estados()).toEqual(alInicio);

  // Rosa se adelanta con el baño: no cuenta como de Mateo ni se deshace con lo suyo.
  await marcar(rosa.page, "Baño").click();
  await expect(rosa.page.getByText("Marcado como hecho.")).toBeVisible();
  await hoja.getByRole("button", { name: "Marcar como hechos (5)" }).click();
  await hoja.getByRole("button", { name: "Sí, los 5 se hicieron" }).click();
  await expect(mateo.page.getByText("4 cuidados marcados como hechos. 1 ya estaba marcado.")).toBeVisible();
  await expect(hoja).toHaveCount(0);
  expect((await estados()).filter((e) => e.endsWith("done"))).toEqual([
    "Baño done", "Paseo done", "Paseo done", "Paseo done", "Pastilla done",
  ]);
  await mateo.page.getByRole("status").getByRole("button", { name: "Deshacer" }).click();
  await expect(mateo.page.getByText("4 cuidados volvieron a quedar pendientes.")).toBeVisible();
  expect((await estados()).filter((e) => !e.endsWith("pending"))).toEqual(["Baño done"]);

  // Omitir no pide confirmar: no da nada por hecho.
  await abrir(mateo.page);
  await hoja.getByRole("button", { name: "Elegir las 2 veces" }).click();
  await hoja.getByRole("button", { name: "No se hicieron, omitir (2)" }).click();
  await expect(mateo.page.getByText("2 cuidados omitidos.")).toBeVisible();
  expect((await estados()).filter((e) => e === "Pastilla skipped")).toHaveLength(2);

  for (const { errores } of [rosa, mateo, lucia]) expect(errores).toEqual([]);
});

test("elegir un día y agregar una vacuna a una mascota por su nombre", async ({ browser }) => {
  const { page, supabase, errores } = await persona(browser, "Rosa");
  for (const [p_name, p_species] of [["Misha", "cat"], ["Toby", "dog"]] as const) {
    await supabase.rpc("create_pet", { p_name, p_species });
  }
  const dia = sumarDias(HOY, 10);
  const nombreDelDia = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${dia}T00:00:00Z`),
  );

  // El enlace viejo sigue sirviendo.
  await page.goto(`/calendario?mes=${dia.slice(0, 7)}`);
  await expect(page).toHaveURL(new RegExp(`/hoy\\?mes=${dia.slice(0, 7)}$`));
  await page.getByRole("table").getByRole("link", { name: new RegExp(`\\b${nombreDelDia}: sin cuidados`) }).click();

  // Cada mascota sale con su nombre, sin elegirla en una lista.
  const misha = page.getByRole("region", { name: "Misha" });
  const toby = page.getByRole("region", { name: "Toby" });
  await expect(misha.getByText("No hay cuidados este día.")).toBeVisible();
  await expect(toby.getByText("No hay cuidados este día.")).toBeVisible();
  await expect(page.getByLabel("Mascota")).toHaveCount(0);

  await misha.getByRole("button", { name: "Agregar para Misha" }).click();
  await page.getByRole("link", { name: "Vacuna" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nuevo cuidado" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Misha", exact: true })).toBeVisible();
  await expect(page.getByLabel("Fecha", { exact: true })).toHaveValue(dia);
  await expect(page.getByLabel("Qué hay que hacer")).toHaveValue("Vacuna");
  await page.getByRole("button", { name: "Crear cuidado" }).click();

  await expect(page).toHaveURL(new RegExp(`/hoy\\?dia=${dia}$`));
  await expect(misha.getByRole("link", { name: "Vacuna" })).toBeVisible();
  await expect(toby.getByRole("link", { name: "Vacuna" })).toHaveCount(0);
  await page.getByRole("link", { name: "Volver a hoy" }).click();
  await expect(page.getByRole("heading", { name: /^Hoy, / })).toBeVisible();

  // Sin venir de una mascota, se elige por su nombre.
  await page.goto("/cuidados/nuevo");
  await page.getByRole("button", { name: "Crear cuidado" }).click();
  await expect(page.getByText("Elige una mascota.")).toBeVisible();
  await page.getByLabel("Toby").check();
  await page.getByLabel("Tipo de cuidado").selectOption("bath");
  await page.getByRole("button", { name: "Crear cuidado" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Baño" })).toBeVisible();
  expect(errores).toEqual([]);
});

test("una plantilla elegida en el perfil aparece en el calendario y se puede editar", async ({ browser }) => {
  const { page, supabase, errores } = await persona(browser, "Rosa");
  const { data: toby } = await supabase.rpc("create_pet", { p_name: "Toby", p_species: "dog" });
  await page.goto(`/mascotas/${toby}/plantillas`);
  await page.getByLabel("Baño", { exact: true }).check();
  await page.getByRole("button", { name: "Agregar al calendario" }).click();
  await expect(page).toHaveURL(new RegExp(`/mascotas/${toby}$`));

  await page.goto("/hoy");
  await expect(marcar(page, "Baño")).toBeVisible();
  await page.getByRole("link", { name: "Ver todos los cuidados" }).click();
  // En el calendario hay otro enlace "Baño": espera a salir de ahí.
  await expect(page).toHaveURL(/\/cuidados$/);
  await expect(page.getByRole("heading", { level: 1, name: "Cuidados" })).toBeVisible();
  await page.getByRole("link", { name: "Baño" }).click();
  await expect(page.getByText("Cada mes", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Cada", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Cada 3 meses", { exact: true })).toBeVisible();
  expect(errores).toEqual([]);
});

test("Hoy abre con lo atrasado y lo del día; el mes y anotar están a un toque", async ({ browser }) => {
  const { page, supabase, errores } = await persona(browser, "Rosa");
  await page.goto("/hoy");
  const secciones = page.getByRole("navigation", { name: "Secciones" });
  // Sin mascotas no hay nada que anotar.
  await expect(secciones.getByRole("link")).toHaveCount(4);
  await expect(secciones.getByRole("button", { name: "Anotar" })).toHaveCount(0);

  const { data: toby } = await supabase.rpc("create_pet", { p_name: "Toby", p_species: "dog" });
  for (const [title, dias] of [["Baño", -2], ["Paseo", 0]] as const) {
    const { error } = await supabase
      .from("care_plans")
      .insert({ pet_id: toby!, kind: "other", title, starts_on: sumarDias(HOY, dias) });
    expect(error).toBeNull();
  }
  await page.goto("/hoy");
  await expect(page.getByText("Falta 1 cuidado de hoy y hay 1 atrasado.")).toBeInViewport();
  await expect(marcar(page, "Baño")).toBeInViewport();
  await expect(marcar(page, "Paseo")).toBeInViewport();
  await expect(page.getByRole("table")).toHaveCount(0);

  // La fila entera lleva al cuidado, y la flecha regresa.
  await page.getByRole("listitem").filter({ hasText: "Tocaba" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Baño" })).toBeVisible();
  await page.getByRole("link", { name: "Volver al calendario" }).click();

  await page.getByRole("link", { name: "Semana siguiente" }).click();
  await expect(page).toHaveURL(new RegExp(`/hoy\\?dia=${sumarDias(HOY, 7)}$`));
  await page.getByRole("link", { name: "Volver a hoy" }).click();
  await page.getByRole("link", { name: "Ver mes" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByRole("link", { name: "Ver semana" }).click();
  await expect(page.getByRole("table")).toHaveCount(0);

  await secciones.getByRole("button", { name: "Anotar" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Un gasto/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByLabel("Monto en soles")).toBeInViewport();
  await secciones.getByRole("button", { name: "Anotar" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Un cuidado/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nuevo cuidado" })).toBeVisible();
  // Mientras se escribe, el pie es del botón de guardar.
  await expect(secciones).toBeHidden();
  await expect(page.getByRole("button", { name: "Crear cuidado" })).toBeInViewport();
  expect(errores).toEqual([]);
});

test("marcar desde la notificación, sin abrir la app", async ({ browser }) => {
  const { rosa, mateo, lucia, toby } = await familia(browser);
  await rosa.supabase
    .from("care_plans")
    .insert({ pet_id: toby, kind: "medication", title: "Pastilla", starts_on: HOY });
  const { data: evento } = await rosa.supabase.from("care_events").select("id").single();

  /** Recibe el aviso, toca "Ya lo hice" y devuelve lo que dice el aviso que queda. */
  async function tocarYaLoHice({ page }: { page: Page }) {
    await page.goto("/hoy");
    const nuevo = page.context().waitForEvent("serviceworker");
    await page.evaluate(() => navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready));
    const sw = await nuevo;
    return sw.evaluate(async (id) => {
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const yo = self as any;
      // El navegador de pruebas no muestra avisos: se imita solo esa parte.
      let visible: any;
      yo.registration.showNotification = async (title: string, opciones: object) => {
        visible = { title, ...opciones, close() {} };
      };
      const lanzar = async (tipo: string, datos: object) => {
        const pendientes: Promise<unknown>[] = [];
        const waitUntil = (p: Promise<unknown>) => pendientes.push(p);
        yo.dispatchEvent(Object.assign(new Event(tipo), datos, { waitUntil }));
        await Promise.all(pendientes);
      };
      const datos = { title: "Toby", body: "Toca hoy", url: `/cuidados/evento/${id}`, tag: "t", marcar: id };
      await lanzar("push", { data: { json: () => datos } });
      const [boton] = visible.actions;
      if (boton.title !== "Ya lo hice") throw new Error(boton.title);
      await lanzar("notificationclick", { notification: visible, action: boton.action });
      return visible.body as string;
    }, evento!.id);
  }

  expect(await tocarYaLoHice(lucia)).toMatch(/^No tienes permiso/);
  expect(await tocarYaLoHice(mateo)).toBe("Marcado como hecho.");
  expect(await tocarYaLoHice(rosa)).toMatch(/^Ya estaba marcado\. Lo hizo Mateo/);
  await rosa.page.reload();
  await expect(rosa.page.getByText(/^Lo hizo Mateo a las?/)).toBeVisible();

  // Sin sesión no se marca nada, y otro sitio no puede mandar un formulario.
  const anonimo = await (await browser.newContext()).request.post("/api/cuidados/marcar", { data: { id: evento!.id } });
  expect(anonimo.status()).toBe(401);
  const formulario = await rosa.page.request.post("/api/cuidados/marcar", { form: { id: evento!.id } });
  expect(formulario.status()).toBe(415);
});

test("el enlace del grupo abre la vez que toca y se marca con un botón", async ({ browser }) => {
  const { rosa, mateo, lucia, toby } = await familia(browser);
  const { data: plan } = await rosa.supabase
    .from("care_plans")
    .insert({
      pet_id: toby,
      kind: "medication",
      title: "Pastilla",
      starts_on: sumarDias(HOY, -1),
      repeat_every: 1,
      repeat_unit: "day",
    })
    .select("id")
    .single();
  const compartido = (page: Page) =>
    page.evaluate(() => (window as unknown as { compartido: ShareData }).compartido);
  await rosa.page.addInitScript(() => {
    navigator.share = async (datos) => {
      Object.assign(window, { compartido: datos });
    };
  });

  await rosa.page.goto(`/cuidados/${plan!.id}`);
  await rosa.page.getByRole("button", { name: "Compartir enlace fijo" }).click();
  const { url, text } = await compartido(rosa.page);
  expect(url).toMatch(new RegExp(`/cuidados/${plan!.id}/toca$`));
  expect(text).toContain("Pastilla de Toby");

  // Abrirlo no marca nada; el botón está a la vista.
  await mateo.page.goto(url!);
  await expect(mateo.page).toHaveURL(/\/cuidados\/evento\//);
  const boton = mateo.page.getByRole("button", { name: "Ya lo hice" });
  await expect(boton).toBeInViewport();
  await expect(mateo.page.getByText("Hoy", { exact: true }).first()).toBeVisible();

  await rosa.page.goto(url!);
  await rosa.page.getByRole("button", { name: "Pedirlo en el grupo" }).click();
  expect((await compartido(rosa.page)).text).toBe("Toca hoy: Pastilla de Toby. ¿Quién se encarga? Márcalo aquí:");

  await boton.click();
  await expect(mateo.page.getByText(/^Lo hiciste tú/)).toBeVisible();
  // Quien llega después ve quién lo hizo, no la pastilla de mañana.
  await lucia.page.goto(url!);
  await expect(lucia.page.getByText(/^Lo hizo Mateo/)).toBeVisible();
  await expect(lucia.page.getByRole("button", { name: "Ya lo hice" })).toHaveCount(0);

  // Sin sesión pide entrar y recuerda a dónde iba.
  const sinSesion = await (await browser.newContext()).newPage();
  await sinSesion.goto(url!);
  await expect(sinSesion).toHaveURL(new RegExp(`/entrar\\?next=${encodeURIComponent(new URL(url!).pathname)}`));
  for (const { errores } of [rosa, mateo, lucia]) expect(errores).toEqual([]);
});

test("nadie borra sin querer lo que hizo otra persona, ni pierde su nota", async ({ browser }) => {
  const { rosa, mateo, lucia, toby } = await familia(browser);
  await rosa.supabase.from("care_plans").insert({
    pet_id: toby,
    kind: "medication",
    title: "Pastilla",
    starts_on: HOY,
    repeat_every: 1,
    repeat_unit: "day",
  });
  const { data: eventos } = await rosa.supabase.from("care_events").select("id").order("due_on").limit(2);
  const [deHoy, deManana] = eventos!.map((e) => e.id);

  // Lo de mañana marcado hoy no hace parecer que lo de hoy ya está.
  expect((await mateo.supabase.rpc("complete_care_event", { p_event_id: deManana })).error).toBeNull();
  await rosa.page.goto("/hoy");
  await expect(rosa.page.getByText("Falta 1 cuidado de hoy.")).toBeVisible();
  await expect(rosa.page.getByText(/Lo hizo Mateo/)).toHaveCount(0);

  // Solo lectura: la fila entera lleva al cuidado, sin un círculo que no responde.
  await lucia.page.goto("/hoy");
  await lucia.page.getByRole("listitem").filter({ hasText: "Todavía nadie" }).first().click({ position: { x: 30, y: 30 } });
  await expect(lucia.page).toHaveURL(/\/cuidados\/evento\//);

  // Rosa escribe una nota, pero Mateo marca antes: la nota sigue a la vista.
  await rosa.page.goto(`/cuidados/evento/${deHoy}`);
  await rosa.page.getByLabel("Nota de esta vez").fill("La escupió");
  await mateo.supabase.rpc("complete_care_event", { p_event_id: deHoy });
  await rosa.page.getByRole("button", { name: "Ya lo hice" }).click();
  await expect(rosa.page.getByText(/Lo hizo Mateo .+ Tu nota no se guardó: «La escupió»/)).toBeVisible();

  // Quitar lo de Mateo pide confirmar, aquí y en Hoy.
  await rosa.page.getByRole("button", { name: "Deshacer" }).click();
  const hoja = rosa.page.getByRole("dialog", { name: "¿Quitar lo que marcó otra persona?" });
  await hoja.getByRole("button", { name: "Dejarlo como está" }).click();
  await expect(hoja).toBeHidden();
  await rosa.page.goto("/hoy");
  await rosa.page.getByRole("button", { name: "Hecho. Deshacer: Pastilla de Toby" }).click();
  await expect(hoja.getByText(/^Lo hizo Mateo/)).toBeVisible();
  await hoja.getByRole("button", { name: "Quitar la marca" }).click();
  await expect(marcar(rosa.page, "Pastilla")).toBeVisible();
  for (const { errores } of [rosa, mateo, lucia]) expect(errores).toEqual([]);
});

test("nadie de fuera ve un cuidado ajeno", async ({ browser }) => {
  const [rosa, extrana] = await Promise.all([persona(browser, "Rosa"), persona(browser, "Eva")]);
  const { data: pet } = await rosa.supabase.rpc("create_pet", { p_name: "Toby", p_species: "dog" });
  const { data: plan } = await rosa.supabase
    .from("care_plans")
    .insert({ pet_id: pet!, kind: "bath", title: "Baño secreto", starts_on: HOY })
    .select("id")
    .single();
  const { data: evento } = await rosa.supabase.from("care_events").select("id").single();

  for (const ruta of [
    `/cuidados/${plan!.id}`,
    `/cuidados/${plan!.id}/editar`,
    `/cuidados/${plan!.id}/toca`,
    `/cuidados/evento/${evento!.id}`,
    "/cuidados/no-es-un-id",
  ]) {
    await extrana.page.goto(ruta);
    await expect(extrana.page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(extrana.page.getByText("Baño secreto")).toHaveCount(0);
  }
  await extrana.page.goto("/hoy");
  await expect(extrana.page.getByRole("heading", { name: "Primero, una mascota" })).toBeVisible();
});

test("mandar por WhatsApp lo que falta hoy, con cualquier rol", async ({ browser }) => {
  const { rosa, mateo, lucia, toby } = await familia(browser);
  const { data: misha } = await rosa.supabase.rpc("create_pet", {
    p_name: "Misha",
    p_species: "cat",
    p_collar_color: "azul",
  });
  await rosa.page.goto("/hoy");
  await expect(rosa.page.getByRole("button", { name: "Mandar por WhatsApp" })).toHaveCount(0);

  const { error } = await rosa.supabase.from("care_plans").insert([
    { pet_id: toby, kind: "other", title: "Baño", starts_on: sumarDias(HOY, -1), times: [], assigned_to: null },
    { pet_id: toby, kind: "medication", title: "Pastilla", starts_on: HOY, times: ["08:00"], assigned_to: mateo.id },
    { pet_id: misha!, kind: "other", title: "Arena", starts_on: HOY, times: [], assigned_to: rosa.id },
  ]);
  expect(error).toBeNull();

  const abrir = async (page: Page, ruta = "/hoy") => {
    await page.goto(ruta);
    await page.getByRole("button", { name: "Mandar por WhatsApp" }).press("Enter");
    const hoja = page.getByRole("dialog", { name: "Mandar los pendientes" });
    await expect(hoja).toBeVisible();
    return hoja;
  };
  const mensaje = async (hoja: Awaited<ReturnType<typeof abrir>>) => {
    const url = new URL((await hoja.getByRole("link", { name: "Abrir WhatsApp" }).getAttribute("href"))!);
    expect(url.origin + url.pathname).toBe("https://wa.me/");
    return url.searchParams.get("text")!.replaceAll("\u00a0", " ");
  };
  const deToby = "*Toby*\nAtrasado:\n• Baño (ayer): ¿quién se encarga?\nPara hoy:\n• Pastilla (8:00 a. m.): Mateo";

  // Rosa quita a Misha con el teclado: ese grupo solo cuida a Toby.
  const hoja = await abrir(rosa.page);
  expect(await mensaje(hoja)).toContain("*Misha*\nPara hoy:\n• Arena: Rosa");
  await hoja.getByRole("checkbox", { name: "Misha" }).press("Space");
  const texto = await mensaje(hoja);
  expect(texto).toMatch(/^\*Pendientes de hoy, .+\*\n\n/);
  expect(texto).toContain(deToby);
  expect(texto).not.toContain("Misha");
  expect(texto).toMatch(/Márcalo aquí cuando lo hagas: http:\/\/localhost:\d+\/hoy$/);

  await rosa.page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await hoja.getByRole("button", { name: "Copiar mensaje" }).click();
  await expect(hoja.getByText("Copiado. Ya puedes pegarlo en el grupo.")).toBeVisible();
  const copiado = await rosa.page.evaluate(() => navigator.clipboard.readText());
  expect(copiado.replaceAll("\u00a0", " ")).toBe(texto);

  await hoja.getByRole("checkbox", { name: "Toby" }).uncheck();
  await expect(hoja.getByText("Elige al menos una mascota.")).toBeVisible();
  await expect(hoja.getByRole("button", { name: "Abrir WhatsApp" })).toBeDisabled();
  await rosa.page.keyboard.press("Escape");
  await expect(hoja).toBeHidden();
  await expect(rosa.page.getByRole("button", { name: "Mandar por WhatsApp" })).toBeFocused();

  // Con el filtro va solo lo de esa persona, y el título lo dice.
  const filtrada = await mensaje(await abrir(mateo.page, `/hoy?persona=${mateo.id}`));
  expect(filtrada).toMatch(/^\*Pendientes de Mateo, /);
  expect(filtrada).toContain("Pastilla");
  expect(filtrada).not.toContain("Baño");

  // Quien solo mira también puede avisar: no cambia nada.
  expect(await mensaje(await abrir(lucia.page))).toContain(deToby);

  // Otro día no se ofrece: el mensaje es de lo que falta hoy.
  await rosa.page.goto(`/hoy?dia=${sumarDias(HOY, 1)}`);
  await expect(rosa.page.getByRole("link", { name: "Volver a hoy" })).toBeVisible();
  await expect(rosa.page.getByRole("button", { name: "Mandar por WhatsApp" })).toHaveCount(0);
  expect([...rosa.errores, ...mateo.errores, ...lucia.errores]).toEqual([]);
});

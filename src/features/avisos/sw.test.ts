import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGEN = "https://manada.example";
const codigo = readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8");

type Ventana = { url: string; focus: ReturnType<typeof vi.fn>; navigate: ReturnType<typeof vi.fn> };

function ventana(ruta: string): Ventana {
  const v: Ventana = { url: ORIGEN + ruta, focus: vi.fn(), navigate: vi.fn() };
  v.navigate.mockResolvedValue(v);
  return v;
}

function cargar(ventanas: Ventana[] = [], { Notification = { maxActions: 2 } as object, fetch = vi.fn() } = {}) {
  const oyentes: Record<string, (evento: unknown) => void> = {};
  const self = {
    location: { origin: ORIGEN },
    addEventListener: (tipo: string, oyente: (evento: unknown) => void) => {
      oyentes[tipo] = oyente;
    },
    skipWaiting: vi.fn(),
    Notification,
    registration: { showNotification: vi.fn().mockResolvedValue(undefined) },
    clients: {
      claim: vi.fn(),
      matchAll: vi.fn().mockResolvedValue(ventanas),
      openWindow: vi.fn(),
    },
  };
  const caches = { match: vi.fn(async (ruta: string) => `guardada ${ruta}`) };
  runInNewContext(codigo, { self, URL, fetch, AbortSignal, caches });

  async function lanzar(tipo: string, evento: object) {
    let espera: Promise<unknown> = Promise.resolve();
    oyentes[tipo]({ ...evento, waitUntil: (p: Promise<unknown>) => (espera = p) });
    await espera;
  }
  return { self, lanzar, oyentes };
}

const PENDIENTE = { title: "Luna", body: "Toca hoy: Pastilla", url: "/cuidados/evento/e1", tag: "t1", marcar: "e1" };

const aviso = (url?: unknown) => ({ notification: { close: vi.fn(), data: { url } } });

describe("sw.js", () => {
  it("muestra el aviso recibido", async () => {
    const { self, lanzar } = cargar();
    const datos = { title: "Luna", body: "Toca antipulgas", url: "/cuidados/1", tag: "e1" };
    await lanzar("push", { data: { json: () => datos } });
    expect(self.registration.showNotification).toHaveBeenCalledWith(
      "Luna",
      expect.objectContaining({ body: "Toca antipulgas", tag: "e1", data: { url: "/cuidados/1" } }),
    );
  });

  it("aguanta un mensaje vacío o que no es JSON", async () => {
    const { self, lanzar } = cargar();
    await lanzar("push", { data: null });
    await lanzar("push", {
      data: {
        json: () => {
          throw new SyntaxError();
        },
      },
    });
    expect(self.registration.showNotification).toHaveBeenCalledTimes(2);
    expect(self.registration.showNotification).toHaveBeenLastCalledWith(
      "Manada",
      expect.objectContaining({ data: { url: "/hoy" } }),
    );
  });

  it("al tocarlo abre el cuidado", async () => {
    const { self, lanzar } = cargar();
    await lanzar("notificationclick", aviso("/cuidados/1"));
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGEN}/cuidados/1`);
  });

  it("reutiliza una ventana abierta", async () => {
    const abierta = ventana("/hoy");
    const { self, lanzar } = cargar([abierta]);
    await lanzar("notificationclick", aviso("/cuidados/1"));
    expect(abierta.navigate).toHaveBeenCalledWith(`${ORIGEN}/cuidados/1`);
    expect(abierta.focus).toHaveBeenCalled();
    expect(self.clients.openWindow).not.toHaveBeenCalled();
  });

  it("ofrece marcar desde el aviso donde se puede", async () => {
    const { self, lanzar } = cargar();
    await lanzar("push", { data: { json: () => PENDIENTE } });
    expect(self.registration.showNotification).toHaveBeenCalledWith(
      "Luna",
      expect.objectContaining({
        body: "Toca hoy: Pastilla",
        actions: [{ action: "hecho", title: "Ya lo hice" }],
      }),
    );
  });

  it("en iPhone, sin botones, dice que se toque el aviso", async () => {
    const { self, lanzar } = cargar([], { Notification: {} });
    await lanzar("push", { data: { json: () => PENDIENTE } });
    const [, opciones] = self.registration.showNotification.mock.calls[0];
    expect(opciones.body).toBe("Toca hoy: Pastilla\nToca para marcarlo.");
    expect(opciones).not.toHaveProperty("actions");
  });

  const tocarBoton = {
    action: "hecho",
    notification: { ...PENDIENTE, close: vi.fn(), data: { url: PENDIENTE.url, marcar: "e1" } },
  };

  it("el botón marca sin abrir la app y cuenta cómo quedó", async () => {
    const mensaje = "Ya estaba marcado. Lo hizo Mateo a las 8:05 a. m.";
    const fetch = vi.fn().mockResolvedValue({ json: async () => ({ ok: true, mensaje }) });
    const { self, lanzar } = cargar([], { fetch });
    await lanzar("notificationclick", tocarBoton);
    expect(fetch).toHaveBeenCalledWith(
      "/api/cuidados/marcar",
      expect.objectContaining({ method: "POST", body: '{"id":"e1"}' }),
    );
    expect(self.registration.showNotification).toHaveBeenCalledWith(
      "Luna",
      expect.objectContaining({ body: mensaje, tag: "t1", data: { url: PENDIENTE.url } }),
    );
    expect(self.clients.openWindow).not.toHaveBeenCalled();
  });

  it("sin conexión avisa que no se marcó y deja abrirlo", async () => {
    const { self, lanzar } = cargar([], { fetch: vi.fn().mockRejectedValue(new TypeError()) });
    await lanzar("notificationclick", tocarBoton);
    expect(self.registration.showNotification).toHaveBeenCalledWith(
      "Luna",
      expect.objectContaining({
        body: expect.stringContaining("No pudimos marcarlo"),
        data: { url: PENDIENTE.url },
      }),
    );
  });

  function pedir(fetch: NonNullable<Parameters<typeof cargar>[1]>["fetch"], request: object, preloadResponse?: unknown) {
    const { oyentes } = cargar([], { fetch });
    const respondWith = vi.fn();
    oyentes.fetch({ request, preloadResponse: Promise.resolve(preloadResponse), respondWith });
    return respondWith;
  }
  const PANTALLA = { mode: "navigate", method: "GET" };

  it("al abrir una pantalla sin internet muestra la guardada", async () => {
    const respuesta = pedir(vi.fn().mockRejectedValue(new TypeError()), PANTALLA);
    expect(await respuesta.mock.calls[0][0]).toBe("guardada /sin-conexion.html");
  });

  it("con internet entrega siempre lo que responde el servidor", async () => {
    const red = vi.fn().mockResolvedValue("de la red");
    expect(await pedir(red, PANTALLA).mock.calls[0][0]).toBe("de la red");
    expect(await pedir(red, PANTALLA, "adelantada").mock.calls[0][0]).toBe("adelantada");
    expect(red).toHaveBeenCalledTimes(1);
  });

  it("no toca los datos, las fotos ni los formularios", () => {
    expect(pedir(vi.fn(), { mode: "cors", method: "GET" })).not.toHaveBeenCalled();
    expect(pedir(vi.fn(), { mode: "no-cors", method: "GET" })).not.toHaveBeenCalled();
    expect(pedir(vi.fn(), { mode: "navigate", method: "POST" })).not.toHaveBeenCalled();
  });

  it("nunca abre otro sitio", async () => {
    const { self, lanzar } = cargar();
    await lanzar("notificationclick", aviso("https://otro.example/x"));
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGEN}/hoy`);
  });
});

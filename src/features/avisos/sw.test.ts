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

function cargar(ventanas: Ventana[] = []) {
  const oyentes: Record<string, (evento: unknown) => void> = {};
  const self = {
    location: { origin: ORIGEN },
    addEventListener: (tipo: string, oyente: (evento: unknown) => void) => {
      oyentes[tipo] = oyente;
    },
    skipWaiting: vi.fn(),
    registration: { showNotification: vi.fn().mockResolvedValue(undefined) },
    clients: {
      claim: vi.fn(),
      matchAll: vi.fn().mockResolvedValue(ventanas),
      openWindow: vi.fn(),
    },
  };
  runInNewContext(codigo, { self, URL });

  async function lanzar(tipo: string, evento: object) {
    let espera: Promise<unknown> = Promise.resolve();
    oyentes[tipo]({ ...evento, waitUntil: (p: Promise<unknown>) => (espera = p) });
    await espera;
  }
  return { self, lanzar };
}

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

  it("nunca abre otro sitio", async () => {
    const { self, lanzar } = cargar();
    await lanzar("notificationclick", aviso("https://otro.example/x"));
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGEN}/hoy`);
  });
});

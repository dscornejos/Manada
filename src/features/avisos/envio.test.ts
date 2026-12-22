import { describe, expect, it, vi } from "vitest";
import { enviarRecordatorios, type Almacen, type Cierre } from "./envio";
import type { Aviso, Correo } from "./mensajes";
import type { Dispositivo, ResultadoPush } from "./push";

const aviso = (id: string, cambios: Partial<Aviso> = {}): Aviso => ({
  id,
  canal: "push",
  persona: "ana",
  correo: "ana@example.com",
  zona: "America/Lima",
  mascota: "Luna",
  evento: `evento-${id}`,
  titulo: "Baño",
  dia: "2027-03-10",
  hora: null,
  ...cambios,
});
const celular = (id: string): Dispositivo => ({ id, endpoint: `https://fcm.googleapis.com/${id}`, p256dh: "k", auth_key: "a" });

/** Imita la base: entrega cada tanda una vez y pasa al correo lo que falló en el celular. */
function almacen(tandas: Aviso[][], dispositivos: Record<string, Dispositivo[]> = {}) {
  const cierres: Record<string, Cierre> = {};
  const pasan: Aviso[] = [];
  const quitados: string[] = [];
  const conExito: string[] = [];
  const todos = new Map(tandas.flat().map((a) => [a.id, a]));
  const base: Almacen = {
    tomar: async ({ correo }) => tandas.shift() ?? (correo ? pasan.splice(0) : []),
    cerrar: async (id, cierre) => {
      cierres[id] = cierre;
      const a = todos.get(id)!;
      if (a?.canal === "push" && !cierre.enviado && !cierre.reintentar) {
        pasan.push({ ...a, id: `${id}-correo`, canal: "email" });
      }
    },
    dispositivos: async (personas) => new Map(personas.map((p) => [p, dispositivos[p] ?? []])),
    quitarDispositivo: async (id) => void quitados.push(id),
    marcarExito: async (id) => void conExito.push(id),
  };
  return { base, cierres, quitados, conExito };
}

const push = (resultados: Record<string, ResultadoPush>) =>
  vi.fn(async (d: Dispositivo) => resultados[d.id]);
const correo = () => vi.fn(async () => {});
const APP = "https://manada.example";

describe("enviarRecordatorios", () => {
  it("avisa en todos los celulares de la persona y no manda correo", async () => {
    const m = almacen([[aviso("1")]], { ana: [celular("a"), celular("b")] });
    const [p, c] = [push({ a: { estado: "ok" }, b: { estado: "ok" } }), correo()];
    expect(await enviarRecordatorios({ almacen: m.base, push: p, correo: c, app: APP })).toEqual({ enviados: 1, fallidos: 0 });
    expect(p).toHaveBeenCalledTimes(2);
    expect(c).not.toHaveBeenCalled();
    expect(m.cierres).toEqual({ "1": { enviado: true } });
    expect(m.conExito.sort()).toEqual(["a", "b"]);
  });

  it("basta con que un celular lo reciba; el que ya no existe se quita", async () => {
    const m = almacen([[aviso("1")]], { ana: [celular("a"), celular("b")] });
    await enviarRecordatorios({
      almacen: m.base,
      push: push({ a: { estado: "baja", motivo: "push 410" }, b: { estado: "ok" } }),
      correo: correo(),
      app: APP,
    });
    expect(m.cierres["1"]).toEqual({ enviado: true });
    expect(m.quitados).toEqual(["a"]);
  });

  it("si ningún celular lo recibe, llega un correo en la misma pasada", async () => {
    const m = almacen([[aviso("1")]], { ana: [celular("a")] });
    const c = correo();
    await enviarRecordatorios({ almacen: m.base, push: push({ a: { estado: "error", motivo: "push 500" } }), correo: c, app: APP });
    expect(m.cierres["1"]).toEqual({ enviado: false, error: "push 500", reintentar: false });
    expect(c).toHaveBeenCalledTimes(1);
    expect(m.cierres["1-correo"]).toEqual({ enviado: true });
  });

  it("sin correo configurado, reintenta el celular salvo que ya no exista", async () => {
    const error = almacen([[aviso("1")]], { ana: [celular("a")] });
    await enviarRecordatorios({ almacen: error.base, push: push({ a: { estado: "error", motivo: "push 500" } }), correo: null, app: APP });
    expect(error.cierres["1"]).toMatchObject({ enviado: false, reintentar: true });
    const baja = almacen([[aviso("1")]], { ana: [celular("a")] });
    await enviarRecordatorios({ almacen: baja.base, push: push({ a: { estado: "baja", motivo: "push 410" } }), correo: null, app: APP });
    expect(baja.cierres["1"]).toMatchObject({ enviado: false, reintentar: false });
  });

  it("junta los correos de una persona, sin mezclar personas", async () => {
    const beto = { canal: "email", persona: "beto", correo: "beto@example.com" } as const;
    const m = almacen([[aviso("1", { canal: "email" }), aviso("2", { canal: "email" }), aviso("3", beto)]]);
    const c = vi.fn<(correo: Correo) => Promise<void>>().mockResolvedValue();
    expect(await enviarRecordatorios({ almacen: m.base, push: null, correo: c, app: APP })).toEqual({ enviados: 3, fallidos: 0 });
    expect(c.mock.calls.map(([x]) => [x.to, x.subject])).toEqual([
      ["ana@example.com", "Tienes 2 cuidados por hacer"],
      ["beto@example.com", "Luna: Baño"],
    ]);
  });

  it("un correo que falla se reintenta y no frena a los demás", async () => {
    const m = almacen([[aviso("1", { canal: "email" }), aviso("2", { canal: "email", persona: "beto", correo: "beto@example.com" })]]);
    const c = vi.fn(async ({ to }: { to: string }) => {
      if (to.startsWith("ana")) throw new Error("buzón lleno");
    });
    expect(await enviarRecordatorios({ almacen: m.base, push: null, correo: c, app: APP })).toEqual({ enviados: 1, fallidos: 1 });
    expect(m.cierres["1"]).toEqual({ enviado: false, error: "buzón lleno", reintentar: true });
    expect(m.cierres["2"]).toEqual({ enviado: true });
  });

  it("sigue con la próxima tanda hasta terminar, o hasta que se acabe el tiempo", async () => {
    const tandas = () => [[aviso("1", { canal: "email" })], [aviso("2", { canal: "email" })]];
    const todo = almacen(tandas());
    await enviarRecordatorios({ almacen: todo.base, push: null, correo: correo(), app: APP });
    expect(Object.keys(todo.cierres)).toEqual(["1", "2"]);
    const corto = almacen(tandas());
    await enviarRecordatorios({ almacen: corto.base, push: null, correo: correo(), app: APP, limiteMs: 0 });
    expect(Object.keys(corto.cierres)).toEqual(["1"]);
  });

  it("si la base no deja cerrar un aviso, los demás igual se cierran", async () => {
    const silencio = vi.spyOn(console, "error").mockImplementation(() => {});
    const m = almacen([[aviso("1", { canal: "email" }), aviso("2", { canal: "email" })]]);
    const cerrar = m.base.cerrar;
    m.base.cerrar = async (id, cierre) => {
      if (id === "1") throw new Error("base caída");
      return cerrar(id, cierre);
    };
    await enviarRecordatorios({ almacen: m.base, push: null, correo: correo(), app: APP });
    expect(m.cierres["2"]).toEqual({ enviado: true });
    expect(silencio).toHaveBeenCalled();
    silencio.mockRestore();
  });
});

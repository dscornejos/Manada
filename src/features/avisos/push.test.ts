import { createECDH, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";
import { crearEnvioPush, esServicioDePush } from "./push";

describe("esServicioDePush", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-by3p.notify.windows.com/w/?token=abc",
  ])("acepta %s", (url) => expect(esServicioDePush(url)).toBe(true));

  it.each([
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://usuario@fcm.googleapis.com/x",
    "https://fcm.googleapis.com.malo.example/x",
    "https://malo.example/fcm.googleapis.com",
    "https://malo.example#.push.apple.com",
    "https://malonotify.windows.com/x",
    "https://127.0.0.1/x",
    "no es una url",
  ])("rechaza %s", (url) => expect(esServicioDePush(url)).toBe(false));
});

const claves = generateVAPIDKeys();
const vapid = { subject: "https://manada.example", publicKey: claves.publicKey, privateKey: claves.privateKey };
const aviso = { title: "Luna", body: "Toca hoy: Baño", url: "/cuidados/evento/e1", tag: "cuidado-e1" };

function celular(endpoint = "https://fcm.googleapis.com/fcm/send/abc") {
  const llave = createECDH("prime256v1");
  const auth = randomBytes(16).toString("base64url");
  return { llave, auth, dispositivo: { id: "s1", endpoint, p256dh: llave.generateKeys("base64url"), auth_key: auth } };
}

describe("crearEnvioPush", () => {
  it("manda un mensaje firmado que solo ese celular puede leer", async () => {
    const { llave, auth, dispositivo } = celular();
    const pedir = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }));
    expect(await crearEnvioPush(vapid, pedir)(dispositivo, aviso)).toEqual({ estado: "ok" });

    const [url, opciones] = pedir.mock.calls[0];
    expect(url).toBe(dispositivo.endpoint);
    expect(opciones).toMatchObject({ method: "POST", redirect: "manual" });
    const cabeceras = new Headers(opciones!.headers);
    expect(cabeceras.get("authorization")).toContain(vapid.publicKey);
    expect(cabeceras.get("ttl")).toBe("43200");
    expect(cabeceras.get("urgency")).toBe("high");

    // Lo descifra como lo haría el navegador.
    const ece = createRequire(createRequire(import.meta.url).resolve("web-push"))("http_ece");
    const claro = ece.decrypt(Buffer.from(opciones!.body as Uint8Array), {
      version: "aes128gcm",
      privateKey: llave,
      authSecret: auth,
    });
    expect(JSON.parse(claro.toString())).toEqual(aviso);
  });

  it.each([404, 410])("con %i el dispositivo ya no existe", async (status) => {
    const pedir = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));
    expect(await crearEnvioPush(vapid, pedir)(celular().dispositivo, aviso)).toMatchObject({ estado: "baja" });
  });

  it.each([302, 403, 500])("con %i es un error y se conserva", async (status) => {
    const pedir = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));
    expect(await crearEnvioPush(vapid, pedir)(celular().dispositivo, aviso)).toEqual({
      estado: "error",
      motivo: `push ${status}`,
    });
  });

  it("sin red, o con claves ilegibles, es un error y no una excepción", async () => {
    const pedir = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("sin red"));
    const enviar = crearEnvioPush(vapid, pedir);
    expect(await enviar(celular().dispositivo, aviso)).toMatchObject({ estado: "error" });
    expect(await enviar({ ...celular().dispositivo, p256dh: "clave" }, aviso)).toMatchObject({ estado: "error" });
  });

  it("nunca llama a una dirección que no es de un servicio de push", async () => {
    const pedir = vi.fn<typeof fetch>();
    const enviar = crearEnvioPush(vapid, pedir);
    expect(await enviar(celular("https://127.0.0.1/x").dispositivo, aviso)).toMatchObject({ estado: "error" });
    expect(pedir).not.toHaveBeenCalled();
  });
});

import { generateRequestDetails } from "web-push";
import type { MensajePush } from "./mensajes";

export type Vapid = { subject: string; publicKey: string; privateKey: string };
export type Dispositivo = { id: string; endpoint: string; p256dh: string; auth_key: string };
export type ResultadoPush =
  | { estado: "ok" }
  /** El navegador canceló la suscripción: ya no sirve. */
  | { estado: "baja"; motivo: string }
  | { estado: "error"; motivo: string };

// Chrome, Edge en Android y Samsung; Firefox; Safari; Edge en Windows.
const SERVICIOS = [
  /^fcm\.googleapis\.com$/,
  /^(.+\.)?push\.services\.mozilla\.com$/,
  /^(.+\.)?push\.apple\.com$/,
  /^(.+\.)?notify\.windows\.com$/,
];

/** El endpoint lo escribe quien se registra: sin esto, el servidor llamaría a cualquier sitio. */
export function esServicioDePush(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const url = new URL(endpoint);
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    SERVICIOS.some((servicio) => servicio.test(url.hostname))
  );
}

// Lo mismo que espera la base antes de dar un aviso por viejo.
const DOCE_HORAS = 12 * 60 * 60;
const ESPERA_MS = 10_000;

/** `pedir` se cambia solo en las pruebas. */
export function crearEnvioPush(vapid: Vapid, pedir: typeof fetch = fetch) {
  return async (dispositivo: Dispositivo, mensaje: MensajePush): Promise<ResultadoPush> => {
    if (!esServicioDePush(dispositivo.endpoint)) {
      return { estado: "error", motivo: "servicio de push desconocido" };
    }
    try {
      const { endpoint, headers, body } = generateRequestDetails(
        {
          endpoint: dispositivo.endpoint,
          keys: { p256dh: dispositivo.p256dh, auth: dispositivo.auth_key },
        },
        JSON.stringify(mensaje),
        { vapidDetails: vapid, TTL: DOCE_HORAS, urgency: "high" },
      );
      // fetch calcula el largo por su cuenta.
      const cabeceras = new Headers(headers as Record<string, string>);
      cabeceras.delete("content-length");
      const respuesta = await pedir(endpoint, {
        method: "POST",
        headers: cabeceras,
        body: new Uint8Array(body!),
        redirect: "manual",
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      await respuesta.body?.cancel();
      if (respuesta.ok) return { estado: "ok" };
      const motivo = `push ${respuesta.status}`;
      return { estado: respuesta.status === 404 || respuesta.status === 410 ? "baja" : "error", motivo };
    } catch (causa) {
      return { estado: "error", motivo: causa instanceof Error ? causa.message : "push" };
    }
  };
}

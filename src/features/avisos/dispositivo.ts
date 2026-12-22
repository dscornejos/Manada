import { z } from "zod";

/** iPadOS se presenta como Mac; se distingue porque tiene pantalla táctil. */
export function esIOS(agente: string, puntosTactiles: number): boolean {
  return /iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && puntosTactiles > 1);
}

/** "Chrome en Android", a partir del user agent guardado. */
export function nombreDispositivo(agente: string | null): string {
  if (!agente) return "Dispositivo";
  const equipo = [
    [/iPhone/, "iPhone"],
    [/iPad/, "iPad"],
    [/Android/, "Android"],
    [/Macintosh/, "Mac"],
    [/Windows/, "Windows"],
    [/Linux/, "Linux"],
  ] as const;
  const navegador = [
    [/Edg(e|A|iOS)?\//, "Edge"],
    [/SamsungBrowser\//, "Samsung Internet"],
    [/(Firefox|FxiOS)\//, "Firefox"],
    [/(Chrome|CriOS)\//, "Chrome"],
    [/Safari\//, "Safari"],
  ] as const;
  const donde = equipo.find(([patron]) => patron.test(agente))?.[1];
  const conQue = navegador.find(([patron]) => patron.test(agente))?.[1];
  if (donde && conQue) return `${conQue} en ${donde}`;
  return donde ?? conQue ?? "Dispositivo";
}

export type EstadoAvisos =
  | "sin-configurar"
  | "ios-sin-instalar"
  | "no-soportado"
  | "bloqueado"
  | "inactivo"
  | "activo";

export function estadoAvisos(equipo: {
  /** Hay clave pública para suscribirse. */
  configurado: boolean;
  soportado: boolean;
  ios: boolean;
  instalada: boolean;
  permiso: NotificationPermission;
  /** Este navegador tiene una suscripción guardada para esta persona. */
  registrado: boolean;
}): EstadoAvisos {
  if (!equipo.configurado) return "sin-configurar";
  if (equipo.ios && !equipo.instalada) return "ios-sin-instalar";
  if (!equipo.soportado) return "no-soportado";
  if (equipo.permiso === "denied") return "bloqueado";
  return equipo.permiso === "granted" && equipo.registrado ? "activo" : "inactivo";
}

export function claveEnBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const texto = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(texto, (letra) => letra.charCodeAt(0));
}

export function mismaClave(actual: ArrayBuffer | null, esperada: Uint8Array): boolean {
  if (!actual) return false;
  const bytes = new Uint8Array(actual);
  return bytes.length === esperada.length && bytes.every((byte, i) => byte === esperada[i]);
}

/** Lo que devuelve `PushSubscription.toJSON()`. Los límites son los de la base. */
export const esquemaSuscripcion = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export const esquemaHora = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Escribe una hora, por ejemplo 08:00.")
  .transform((hora) => hora.slice(0, 5));

export function nombreZona(zona: string): string {
  return zona.slice(zona.lastIndexOf("/") + 1).replace(/_/g, " ");
}

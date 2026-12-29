import type { EstadoAvisos } from "./dispositivo";

export type Pregunta = "permiso" | "guia-iphone";

/**
 * Qué ofrecer a quien ya tiene un cuidado por delante. null: nada, porque ya respondió
 * en este dispositivo, ya dio o negó el permiso, o aquí los avisos no funcionan.
 */
export function queOfrecer(estado: EstadoAvisos, permiso: NotificationPermission, respondio: boolean): Pregunta | null {
  if (respondio) return null;
  if (estado === "ios-sin-instalar") return "guia-iphone";
  return estado === "inactivo" && permiso === "default" ? "permiso" : null;
}

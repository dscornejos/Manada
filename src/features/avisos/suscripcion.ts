"use client";

import { claveEnBytes, esIOS, mismaClave } from "./dispositivo";
import { suscripcionActual } from "./navegador";

/** Clave pública de los avisos. Vacía: no están configurados. */
export const CLAVE = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type Equipo = {
  soportado: boolean;
  ios: boolean;
  instalada: boolean;
  permiso: NotificationPermission;
  endpoint: string | null;
  /** La suscripción es de la clave actual; una anterior ya no recibe nada. */
  claveVigente: boolean;
};

export async function leerEquipo(): Promise<Equipo> {
  const soportado =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const suscripcion = soportado ? await suscripcionActual().catch(() => null) : null;
  return {
    soportado,
    ios: esIOS(navigator.userAgent, navigator.maxTouchPoints),
    instalada:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true,
    permiso: soportado ? Notification.permission : "default",
    endpoint: suscripcion?.endpoint ?? null,
    claveVigente:
      CLAVE !== "" &&
      mismaClave(suscripcion?.options.applicationServerKey ?? null, claveEnBytes(CLAVE)),
  };
}

export async function suscribir(): Promise<PushSubscription> {
  const clave = claveEnBytes(CLAVE);
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const registro = await navigator.serviceWorker.ready;
  const anterior = await registro.pushManager.getSubscription();
  if (anterior) {
    if (mismaClave(anterior.options.applicationServerKey, clave)) return anterior;
    // Quedó de una clave anterior y no sirve para recibir avisos nuevos.
    await anterior.unsubscribe();
  }
  return registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave });
}

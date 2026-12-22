"use client";

/** La suscripción de avisos de este navegador, si ya tiene una. */
export async function suscripcionActual(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registro = await navigator.serviceWorker.getRegistration("/");
  return (await registro?.pushManager?.getSubscription()) ?? null;
}

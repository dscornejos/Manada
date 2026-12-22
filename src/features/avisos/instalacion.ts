"use client";

/**
 * Chrome y Edge avisan una sola vez que la app se puede instalar, en cualquier
 * pantalla. Aquí se guarda ese aviso para usarlo desde Ajustes.
 */
export type EventoInstalar = Event & {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
};

let pendiente: EventoInstalar | null = null;
const oyentes = new Set<() => void>();

function guardar(evento: EventoInstalar | null) {
  pendiente = evento;
  oyentes.forEach((oyente) => oyente());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault();
    guardar(evento as EventoInstalar);
  });
  window.addEventListener("appinstalled", () => guardar(null));
}

export const instalacion = {
  suscribir(oyente: () => void) {
    oyentes.add(oyente);
    return () => oyentes.delete(oyente);
  },
  leer: () => pendiente,
  /** El aviso del navegador solo se puede usar una vez. */
  gastar: () => guardar(null),
};

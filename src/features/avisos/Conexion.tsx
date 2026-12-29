"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { abreOtraPantalla } from "./enlaces";

function escuchar(avisar: () => void) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

/** Deja lista la pantalla "Sin conexión" para la próxima vez que se abra la app. */
function usarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register("/sw.js", { scope: "/", updateViaCache: "none" })
    .catch((causa) => console.warn("No se pudo preparar la app para abrir sin conexión:", causa));
}

/**
 * Avisa cuando se corta internet y deja a la vista lo que ya estaba abierto: sin esto, tocar un
 * enlace cambiaría la lista de hoy por una pantalla de error.
 */
export function Conexion() {
  const conectado = useSyncExternalStore(escuchar, () => navigator.onLine, () => true);
  const [intento, setIntento] = useState(false);

  useEffect(() => {
    // Después de cargar, para no quitarle internet a la pantalla.
    if (document.readyState === "complete") return usarServiceWorker();
    window.addEventListener("load", usarServiceWorker, { once: true });
    return () => window.removeEventListener("load", usarServiceWorker);
  }, []);

  useEffect(() => {
    if (conectado) return;
    const alTocar = (evento: MouseEvent) => {
      const enlace = evento.target instanceof Element && evento.target.closest("a");
      if (!enlace || !abreOtraPantalla(enlace, window.location.href)) return;
      evento.preventDefault();
      evento.stopPropagation();
      setIntento(true);
    };
    document.addEventListener("click", alTocar, true);
    return () => {
      document.removeEventListener("click", alTocar, true);
      setIntento(false);
    };
  }, [conectado]);

  return (
    <div aria-live="polite" className="sticky top-0 z-20">
      {!conectado && (
        <p className="bg-ink px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 text-center text-on-primary">
          {intento
            ? "Sin conexión. Para abrir esa pantalla necesitas internet."
            : "Sin conexión. Puedes ver esta pantalla, pero no guardar cambios."}
        </p>
      )}
    </div>
  );
}

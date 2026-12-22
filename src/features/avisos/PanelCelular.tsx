"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/Button";
import { Card, List, ListRow } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { quitarDispositivo, quitarDispositivoPorEndpoint, registrarDispositivo } from "./actions";
import type { Dispositivo } from "./datos";
import { claveEnBytes, esIOS, estadoAvisos, mismaClave } from "./dispositivo";
import { instalacion } from "./instalacion";
import { suscripcionActual } from "./navegador";

const CLAVE = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type Equipo = {
  soportado: boolean;
  ios: boolean;
  instalada: boolean;
  permiso: NotificationPermission;
  endpoint: string | null;
  /** La suscripción es de la clave actual; una anterior ya no recibe nada. */
  claveVigente: boolean;
};

async function leerEquipo(): Promise<Equipo> {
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

async function suscribir(): Promise<PushSubscription> {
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

export function PanelCelular({ dispositivos }: { dispositivos: Dispositivo[] }) {
  const [equipo, setEquipo] = useState<Equipo | null>(null);
  const [error, setError] = useState("");
  const [ocupado, empezar] = useTransition();
  const pendiente = useSyncExternalStore(instalacion.suscribir, instalacion.leer, () => null);

  const revisar = useCallback(() => leerEquipo().then(setEquipo), []);

  useEffect(() => {
    revisar();
    // El permiso se puede cambiar en los ajustes del navegador y volver.
    document.addEventListener("visibilitychange", revisar);
    return () => document.removeEventListener("visibilitychange", revisar);
  }, [revisar]);

  function hacer(accion: () => Promise<{ error?: string }>, mensaje: string) {
    setError("");
    empezar(async () => {
      try {
        const resultado = await accion();
        setError(resultado.error ?? "");
      } catch (causa) {
        console.warn(mensaje, causa);
        setError(mensaje);
      }
      await revisar();
    });
  }

  function activar() {
    hacer(async () => {
      // El permiso se pide primero: iPhone exige que salga directo del toque.
      if ((await Notification.requestPermission()) !== "granted") return {};
      const suscripcion = await suscribir();
      return registrarDispositivo(suscripcion.toJSON(), navigator.userAgent);
    }, "No pudimos activar los avisos. Revisa tu conexión e inténtalo otra vez.");
  }

  function quitar(dispositivo: Dispositivo) {
    hacer(async () => {
      if (dispositivo.endpoint !== equipo?.endpoint) return quitarDispositivo(dispositivo.id);
      const resultado = await quitarDispositivoPorEndpoint(dispositivo.endpoint);
      if (!resultado.error) await (await suscripcionActual())?.unsubscribe();
      return resultado;
    }, "No pudimos quitar el dispositivo. Inténtalo otra vez.");
  }

  function instalar() {
    const evento = instalacion.leer();
    if (!evento) return;
    instalacion.gastar();
    hacer(async () => {
      await evento.prompt();
      return {};
    }, "No se pudo abrir la instalación. Usa el menú de tu navegador.");
  }

  if (!equipo) {
    return (
      <p role="status" className="text-muted">
        Revisando este dispositivo…
      </p>
    );
  }

  const estado = estadoAvisos({
    ...equipo,
    configurado: CLAVE !== "",
    registrado: equipo.claveVigente && dispositivos.some((d) => d.endpoint === equipo.endpoint),
  });

  return (
    <>
      <FormMessage>{error}</FormMessage>

      <section aria-labelledby="instalar" className="flex flex-col gap-3">
        <h2 id="instalar">Manada en tu pantalla de inicio</h2>
        <Card className="flex flex-col items-start gap-3">
          {equipo.instalada ? (
            <p>Listo: estás usando Manada como app.</p>
          ) : equipo.ios ? (
            <>
              <p>En iPhone y iPad, los avisos solo llegan si agregas Manada a la pantalla de inicio.</p>
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  Abre esta página en Safari. Si llegaste desde WhatsApp u otra app, elige “Abrir en
                  Safari”.
                </li>
                <li>
                  Toca <strong>Compartir</strong>, el cuadrado con una flecha hacia arriba. Si no lo
                  ves, está en el botón <strong>···</strong>.
                </li>
                <li>
                  Elige <strong>Agregar a inicio</strong>.
                </li>
                <li>
                  Si aparece <strong>Abrir como app web</strong>, déjalo activado y toca{" "}
                  <strong>Agregar</strong>.
                </li>
                <li>Abre Manada desde su nuevo ícono. Te pedirá entrar otra vez.</li>
                <li>Vuelve a Ajustes y activa los avisos.</li>
              </ol>
            </>
          ) : pendiente ? (
            <>
              <p>Ábrela con un toque, como cualquier otra app.</p>
              <Button onClick={instalar} disabled={ocupado}>
                Instalar Manada
              </Button>
            </>
          ) : (
            <p>
              Abre el menú de tu navegador y elige <strong>Instalar app</strong> o{" "}
              <strong>Agregar a pantalla de inicio</strong>. Si no aparece, puede que ya esté
              instalada.
            </p>
          )}
        </Card>
      </section>

      <section aria-labelledby="avisos" className="flex flex-col gap-3">
        <h2 id="avisos">Avisos en este dispositivo</h2>
        <Card className="flex flex-col items-start gap-3">
          {estado === "activo" && (
            <p role="status">
              <strong>Avisos activados.</strong> Este dispositivo está en la lista para recibirlos.
            </p>
          )}
          {estado === "inactivo" && (
            <>
              <p>Recibe un aviso cuando toque un cuidado. Tu navegador te pedirá permiso.</p>
              <Button onClick={activar} disabled={ocupado}>
                {ocupado ? "Un momento…" : "Activar avisos"}
              </Button>
            </>
          )}
          {estado === "bloqueado" && (
            <p>
              Los avisos están bloqueados. Permite las notificaciones de Manada en los ajustes de tu
              navegador o de tu celular y vuelve a esta pantalla.
            </p>
          )}
          {estado === "ios-sin-instalar" && (
            <p>Primero agrega Manada a tu pantalla de inicio con los pasos de arriba.</p>
          )}
          {estado === "no-soportado" && (
            <p>
              Este navegador no puede recibir avisos. Prueba con Chrome, Edge, Firefox o Safari
              actualizado.
            </p>
          )}
          {estado === "sin-configurar" && <p>Los avisos todavía no están disponibles.</p>}
        </Card>
      </section>

      <section aria-labelledby="dispositivos" className="flex flex-col gap-3">
        <h2 id="dispositivos">Tus dispositivos</h2>
        {dispositivos.length === 0 ? (
          <p className="text-muted">Todavía no activaste los avisos en ningún dispositivo.</p>
        ) : (
          <List>
            {dispositivos.map((dispositivo) => {
              const esEste = dispositivo.endpoint === equipo.endpoint;
              return (
                <ListRow
                  key={dispositivo.id}
                  title={dispositivo.nombre}
                  detail={`${esEste ? "Este dispositivo. " : ""}Desde el ${dispositivo.desde}.`}
                  trailing={
                    <Button
                      variant="quiet"
                      disabled={ocupado}
                      onClick={() => quitar(dispositivo)}
                      aria-label={`Quitar ${dispositivo.nombre}, desde el ${dispositivo.desde}`}
                    >
                      Quitar
                    </Button>
                  }
                />
              );
            })}
          </List>
        )}
      </section>
    </>
  );
}

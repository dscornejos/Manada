"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Card, List, ListRow } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { quitarDispositivo, quitarDispositivoPorEndpoint, registrarDispositivo } from "./actions";
import type { Dispositivo } from "./datos";
import { estadoAvisos } from "./dispositivo";
import { instalacion } from "./instalacion";
import { suscripcionActual } from "./navegador";
import { CLAVE, leerEquipo, suscribir, type Equipo } from "./suscripcion";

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
              <ButtonLink href="/ajustes/avisos/iphone">Ver los pasos, uno por uno</ButtonLink>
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
            <p>Primero agrega Manada a tu pantalla de inicio con la guía de arriba.</p>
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

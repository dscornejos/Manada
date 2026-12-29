"use client";

import { useEffect, useState, useTransition } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Icono } from "@/components/Icono";
import { Sheet } from "@/components/Sheet";
import { registrarDispositivo } from "./actions";
import { estadoAvisos } from "./dispositivo";
import { queOfrecer, type Pregunta } from "./pregunta";
import { CLAVE, leerEquipo, suscribir } from "./suscripcion";

const RESPONDIO = "avisos-respondido";

// Sin almacenamiento (modo privado) se vuelve a preguntar otro día: no es un error.
function yaRespondio() {
  try {
    return localStorage.getItem(RESPONDIO) !== null;
  } catch {
    return false;
  }
}
function recordarRespuesta() {
  try {
    localStorage.setItem(RESPONDIO, "1");
  } catch {}
}

/**
 * Ofrece los avisos cuando ya hay algo que avisar, una sola vez por dispositivo.
 * Después se activan desde Ajustes.
 */
export function PedirAvisos({ mascota, titulo, cuando }: { mascota: string; titulo: string; cuando: string }) {
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const [fin, setFin] = useState<"activados" | "bloqueados" | null>(null);
  const [error, setError] = useState("");
  const [ocupado, empezar] = useTransition();

  useEffect(() => {
    let vigente = true;
    void leerEquipo().then((equipo) => {
      const estado = estadoAvisos({ ...equipo, configurado: CLAVE !== "", registrado: false });
      if (vigente) setPregunta(queOfrecer(estado, equipo.permiso, yaRespondio()));
    });
    return () => {
      vigente = false;
    };
  }, []);

  function cerrar() {
    recordarRespuesta();
    setPregunta(null);
  }

  function activar() {
    setError("");
    empezar(async () => {
      try {
        // El permiso se pide primero: iPhone exige que salga directo del toque.
        const permiso = await Notification.requestPermission();
        if (permiso === "denied") return setFin("bloqueados");
        if (permiso !== "granted") return;
        const resultado = await registrarDispositivo((await suscribir()).toJSON(), navigator.userAgent);
        if (resultado.error) setError(resultado.error);
        else setFin("activados");
      } catch (causa) {
        console.warn("No se pudieron activar los avisos:", causa);
        setError("No pudimos activar los avisos. Revisa tu conexión e inténtalo otra vez.");
      }
    });
  }

  if (!pregunta) return null;

  if (fin) {
    return (
      <Sheet open onClose={cerrar} title={fin === "activados" ? "Listo, te avisaremos" : "Los avisos quedaron apagados"}>
        <div className="flex flex-col gap-4">
          <p role="status">
            {fin === "activados"
              ? `Este dispositivo recibirá los cuidados de ${mascota} a su hora.`
              : "Para recibirlos, permite las notificaciones en los ajustes de tu navegador o de tu celular."}
          </p>
          <Button onClick={cerrar}>Entendido</Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open onClose={cerrar} title={`¿Te avisamos cuando le toque a ${mascota}?`}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-list bg-ground p-3">
          <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-input bg-primary text-on-primary">
            <Icono nombre="hoy" />
          </span>
          <p className="min-w-0 break-words">
            <strong className="block">{titulo}</strong>
            <span className="text-sm text-muted">{cuando}</span>
          </p>
        </div>
        <p className="text-muted">
          {pregunta === "permiso"
            ? "El aviso llega a este dispositivo a la hora de cada cuidado. Puedes apagarlo cuando quieras."
            : "En iPhone y iPad, los avisos llegan si la app está en tu pantalla de inicio. Son cuatro pasos cortos."}
        </p>
        <FormMessage>{error}</FormMessage>
        {pregunta === "permiso" ? (
          <Button onClick={activar} disabled={ocupado}>
            {ocupado ? "Un momento…" : "Sí, avísame"}
          </Button>
        ) : (
          <ButtonLink href="/ajustes/avisos/iphone" onClick={recordarRespuesta}>
            Ver cómo se hace
          </ButtonLink>
        )}
        <Button variant="secondary" onClick={cerrar}>
          Ahora no
        </Button>
      </div>
    </Sheet>
  );
}

"use client";

import { useState } from "react";
import { Button, buttonClass } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { enlaceWhatsApp, mensajeDePendientes, type PendientesDeMascota } from "./pendientes";

function Contenido({ titulo, mascotas }: { titulo: string; mascotas: PendientesDeMascota[] }) {
  // Se guardan las que se quitan: lo que aparezca con la hoja abierta entra en el mensaje.
  const [quitadas, setQuitadas] = useState<ReadonlySet<string>>(new Set());
  const [aviso, setAviso] = useState<{ tono: "ok" | "error"; texto: string }>();
  const elegidas = mascotas.filter((m) => !quitadas.has(m.id));
  const mensaje = mensajeDePendientes(titulo, elegidas, `${window.location.origin}/hoy`);

  const elegir = (id: string, si: boolean) => {
    setAviso(undefined);
    setQuitadas((antes) => new Set(si ? [...antes].filter((otra) => otra !== id) : [...antes, id]));
  };

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje);
      setAviso({ tono: "ok", texto: "Copiado. Ya puedes pegarlo en el grupo." });
    } catch {
      setAviso({ tono: "error", texto: "No pudimos copiarlo. Mantén presionado el mensaje para copiarlo." });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">Tú eliges a quién mandarlo. Manada no envía nada sola.</p>
      {mascotas.length > 1 && (
        <fieldset>
          <legend className="font-semibold">De qué mascotas</legend>
          {mascotas.map((m) => (
            <label key={m.id} className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
              <input
                type="checkbox"
                checked={!quitadas.has(m.id)}
                onChange={(e) => elegir(m.id, e.target.checked)}
                className="size-6 shrink-0 accent-primary"
              />
              <span className="min-w-0 break-words">{m.nombre}</span>
            </label>
          ))}
        </fieldset>
      )}
      {elegidas.length ? (
        <section aria-label="Mensaje" className="rounded-input bg-ground px-4 py-3 break-words whitespace-pre-line">
          {/* Los asteriscos son la negrita de WhatsApp. */}
          {mensaje.split(/\*(.+?)\*/).map((parte, i) => (i % 2 ? <strong key={i}>{parte}</strong> : parte))}
        </section>
      ) : (
        <p>Elige al menos una mascota.</p>
      )}
      <FormMessage tono={aviso?.tono}>{aviso?.texto}</FormMessage>
      <Button variant="secondary" disabled={!elegidas.length} onClick={() => void copiar()}>
        Copiar mensaje
      </Button>
      {/* Solo un botón queda fijo: con la letra grande, dos taparían el mensaje. */}
      <div className="sticky bottom-0 -mx-5 flex flex-col border-t border-line bg-surface px-5 py-3">
        {elegidas.length ? (
          <a href={enlaceWhatsApp(mensaje)} target="_blank" rel="noopener noreferrer" className={buttonClass()}>
            Abrir WhatsApp
          </a>
        ) : (
          <Button disabled>Abrir WhatsApp</Button>
        )}
      </div>
    </div>
  );
}

/** Arma un mensaje con lo que falta hoy, para que la persona lo mande por WhatsApp. */
export function MandarPendientes(props: { titulo: string; mascotas: PendientesDeMascota[] }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setAbierta(true)}>
        Mandar por WhatsApp
      </Button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} title="Mandar los pendientes">
        {abierta && <Contenido {...props} />}
      </Sheet>
    </>
  );
}

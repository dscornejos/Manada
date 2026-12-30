"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { sinPerderPantalla } from "@/lib/envio";
import { elegirEntre } from "./accionesCuentas";
import type { Miembro } from "./datos";

/** Elige entre quiénes se dividen los gastos de una mascota. */
export function ElegirEntre({
  mascota,
  miembros,
  entre,
}: {
  mascota: { id: string; nombre: string };
  miembros: Miembro[];
  entre: string[];
}) {
  const [abierta, setAbierta] = useState(false);
  const [elegidos, setElegidos] = useState(entre);
  const [error, setError] = useState<string>();
  const [guardando, iniciar] = useTransition();

  const guardar = () => {
    if (!elegidos.length) return setError("Elige al menos a una persona.");
    setError(undefined);
    iniciar(async () => {
      const resultado = await sinPerderPantalla(() => elegirEntre(mascota.id, elegidos), {
        error: "No pudimos guardar el cambio. Revisa tu conexión e inténtalo otra vez.",
      });
      if (resultado.error) return setError(resultado.error);
      setAbierta(false);
    });
  };

  return (
    <>
      <Button
        variant="secondary"
        className="w-full"
        aria-label={`Cambiar entre quiénes se divide lo de ${mascota.nombre}`}
        onClick={() => {
          setElegidos(entre);
          setError(undefined);
          setAbierta(true);
        }}
      >
        Cambiar entre quiénes
      </Button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} title={`Dividir lo de ${mascota.nombre}`}>
        {abierta && (
          <div className="flex flex-col gap-4">
            <fieldset>
              <legend className="text-muted">
                Marca a quienes comparten los gastos. A quien pagó y no está marcado se le devuelve
                todo.
              </legend>
              <div className="mt-2 divide-y divide-line">
                {miembros.map((m) => (
                  <label key={m.id} className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
                    <input
                      type="checkbox"
                      checked={elegidos.includes(m.id)}
                      onChange={(evento) => {
                        const si = evento.target.checked;
                        setError(undefined);
                        setElegidos((antes) =>
                          si ? [...antes, m.id] : antes.filter((id) => id !== m.id),
                        );
                      }}
                      className="size-6 shrink-0 accent-primary"
                    />
                    <span className="min-w-0 break-words">{m.nombre}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-sm text-muted">
              Se recuerda solo en este dispositivo. Los demás eligen en el suyo.
            </p>
            <FormMessage>{error}</FormMessage>
            <Button disabled={guardando} onClick={guardar}>
              {guardando ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}

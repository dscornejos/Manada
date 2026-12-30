"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { cx } from "@/components/cx";
import { FormMessage } from "@/components/FormMessage";
import { esIOS } from "@/features/avisos/dispositivo";
import { crearCalendario } from "./ics";
import type { GrupoDeCalendario } from "./opcionesCalendario";

type Celular = "iphone-app" | "iphone" | "otro";

function leerCelular(): Celular {
  if (!esIOS(navigator.userAgent, navigator.maxTouchPoints)) return "otro";
  const instalada =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return instalada ? "iphone-app" : "iphone";
}
const nunca = () => () => {};

const PASOS: Record<Celular, string[]> = {
  "iphone-app": [
    "En el menú que se abre, elige Guardar en Archivos.",
    "Abre la app Archivos y toca manada.ics.",
    "Toca Agregar todos y elige tu calendario.",
  ],
  iphone: ["Tu iPhone te muestra los cuidados.", "Toca Agregar todos y elige tu calendario."],
  otro: [
    "Se descarga el archivo manada.ics. Ábrelo.",
    "Elige tu app de calendario y acepta agregar los eventos.",
    "Revisa que esa app tenga permiso para enviarte notificaciones.",
  ],
};

/**
 * El menú de compartir, con el archivo ya armado. Es la salida de la app instalada en iPhone:
 * ahí, abrir el archivo como página deja la pantalla en blanco y sin forma de volver.
 */
async function compartir(texto: string): Promise<boolean> {
  // Algunas versiones de iPhone no aceptan compartir el tipo de calendario; con el nombre basta.
  const archivo = ["text/calendar", "text/plain"]
    .map((type) => new File([texto], "manada.ics", { type }))
    .find((f) => navigator.canShare?.({ files: [f] }));
  if (!archivo) return false;
  try {
    await navigator.share({ files: [archivo] });
  } catch (motivo) {
    // Cerrar el menú sin elegir nada no es un error.
    if ((motivo as Error).name !== "AbortError") return false;
  }
  return true;
}

/** Sin JavaScript también funciona: es un formulario que descarga el archivo. */
export function ElegirParaCalendario({ grupos, zona }: { grupos: GrupoDeCalendario[]; zona: string }) {
  const celular = useSyncExternalStore(nunca, leerCelular, () => "otro" as const);
  const opciones = grupos.flatMap((g) => g.opciones);
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(
    () => new Set(opciones.filter((o) => o.elegido).map((o) => o.id)),
  );
  const [error, setError] = useState<string>();
  const n = opciones.filter((o) => marcados.has(o.id)).length;

  function elegir(id: string, si: boolean) {
    setError(undefined);
    setMarcados((antes) => {
      const nuevos = new Set(antes);
      if (si) nuevos.add(id);
      else nuevos.delete(id);
      return nuevos;
    });
  }

  function enviar(evento: FormEvent) {
    if (!n) {
      evento.preventDefault();
      return setError("Elige al menos un cuidado.");
    }
    setError(undefined);
    if (celular !== "iphone-app") return;
    evento.preventDefault();
    const texto = crearCalendario(
      opciones.filter((o) => marcados.has(o.id)).flatMap((o) => o.veces),
      { zona, app: window.location.origin, ahora: new Date() },
    );
    void compartir(texto).then((listo) => {
      if (!listo) setError(`No pudimos abrir el menú. Entra a ${window.location.host} desde Safari y hazlo ahí.`);
    });
  }

  return (
    <form action="/cuidados/calendario/manada.ics" onSubmit={enviar} className="flex flex-col gap-6">
      <p>
        Tu celular te avisará a la hora de cada cuidado, aunque los avisos de Manada estén apagados. Elige
        cuáles agregar.
      </p>
      {celular === "iphone" && <input type="hidden" name="ver" value="1" />}

      {grupos.map(({ id, mascota, opciones: suyas }) => (
        <fieldset key={id} className="min-w-0">
          <legend className="mb-2 px-4 font-heading text-lg font-semibold break-words">{mascota}</legend>
          <div className="divide-y divide-line rounded-list bg-surface px-4">
            {suyas.map((o) => (
              <label
                key={o.id}
                className={cx("flex min-h-16 items-center gap-3 py-3", o.veces.length > 0 && "cursor-pointer")}
              >
                <input
                  type="checkbox"
                  name="cuidado"
                  value={o.id}
                  disabled={!o.veces.length}
                  checked={marcados.has(o.id)}
                  onChange={(evento) => elegir(o.id, evento.target.checked)}
                  className="size-6 shrink-0 accent-primary"
                />
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{o.titulo}</span>
                  <span className="block text-sm text-muted">{o.detalle}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="flex flex-col gap-3">
        <FormMessage>{error}</FormMessage>
        <Button type="submit">{n ? `Agregar a mi calendario (${n})` : "Agregar a mi calendario"}</Button>
      </div>

      <section aria-labelledby="pasos">
        <h2 id="pasos" className="mb-2">
          Qué sigue
        </h2>
        <Card>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            {PASOS[celular].map((paso) => (
              <li key={paso}>{paso}</li>
            ))}
          </ol>
        </Card>
      </section>

      <section aria-labelledby="copia">
        <h2 id="copia" className="mb-2">
          Es una copia
        </h2>
        <div className="flex flex-col gap-2 text-muted">
          <p>
            Si cambias un cuidado en Manada, bórralo de tu calendario y agrégalo otra vez. Si lo terminas, solo
            bórralo.
          </p>
          <p>Para que tu familia sepa que ya está hecho, márcalo en Manada: cada evento trae su enlace.</p>
        </div>
      </section>
    </form>
  );
}

"use client";

import { useState, type PointerEvent } from "react";
import { cx } from "@/components/cx";
import { formatFecha } from "@/lib/fechas";
import { formatKg } from "./formato";
import { masCercano, type Grafico } from "./graficoPeso";

/** Con más pesajes, los puntos se tocarían: queda la línea y el punto elegido. */
const MAX_PUNTOS = 12;
const FECHA_CORTA = { day: "numeric", month: "short", year: "numeric" } as const;

/** Línea del peso en el tiempo. La lista de la página tiene los mismos datos en texto. */
export function GraficoPeso({ puntos, marcas, tendencia }: Grafico) {
  const ultimo = puntos.length - 1;
  const [elegido, setElegido] = useState<number | null>(null);
  // Si se borró un pesaje, el elegido puede ya no existir.
  const indice = Math.min(elegido ?? ultimo, ultimo);
  const punto = puntos[indice];
  const linea = puntos.map((p) => `${p.x},${p.y}`).join(" ");
  const etiquetas = marcas.map((m) => ({ ...m, texto: formatKg(m.kg) }));

  function seguir(e: PointerEvent<HTMLDivElement>) {
    const caja = e.currentTarget.getBoundingClientRect();
    setElegido(masCercano(puntos, ((e.clientX - caja.left) / caja.width) * 100));
  }

  return (
    <section aria-labelledby="titulo-grafico">
      <h2 id="titulo-grafico">Cómo cambia</h2>
      <p>{tendencia}</p>
      <p className="mt-3">
        <span className="text-2xl font-semibold">{formatKg(punto.kg)}</span>{" "}
        <span className="text-sm text-muted">{formatFecha(punto.fecha)}</span>
      </p>

      <input
        type="range"
        className="peer sr-only"
        aria-label="Recorrer los pesajes"
        aria-valuetext={`${formatKg(punto.kg)}, ${formatFecha(punto.fecha)}`}
        min={0}
        max={ultimo}
        value={indice}
        onChange={(e) => setElegido(Number(e.target.value))}
      />
      <div
        aria-hidden="true"
        className="mt-1 flex gap-2 rounded-input py-3 outline-offset-2 outline-collar-azul peer-focus-visible:outline-3"
      >
        <div className="min-w-0 flex-1 px-1.5">
          <div
            data-testid="grafico-peso"
            className="relative h-40 touch-pan-y"
            onPointerDown={seguir}
            onPointerMove={seguir}
            onPointerLeave={(e) => e.pointerType === "mouse" && setElegido(null)}
          >
            {marcas.map((m) => (
              <div
                key={m.kg}
                className="absolute inset-x-0 border-t border-line"
                style={{ top: `${m.y}%` }}
              />
            ))}
            <div
              className="absolute inset-y-0 border-l border-field"
              style={{ left: `${punto.x}%` }}
            />
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
            >
              <polygon points={`0,100 ${linea} 100,100`} className="fill-primary/10" />
              <polyline
                points={linea}
                className="fill-none stroke-primary stroke-2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {puntos.map(
              (p, i) =>
                (i === indice || puntos.length <= MAX_PUNTOS) && (
                  <span
                    key={p.fecha}
                    className={cx(
                      "absolute -translate-1/2 rounded-full bg-primary ring-2 ring-surface",
                      i === indice ? "z-10 size-3.5" : "size-2",
                    )}
                    style={{ left: `${p.x}%`, top: `${p.y}%` }}
                  />
                ),
            )}
          </div>
          <div className="mt-3 flex justify-between gap-2 text-sm text-muted">
            <span>{formatFecha(puntos[0].fecha, FECHA_CORTA)}</span>
            <span>{formatFecha(puntos[ultimo].fecha, FECHA_CORTA)}</span>
          </div>
        </div>
        {/* La etiqueta más larga, invisible, da el ancho de la columna. */}
        <div className="relative h-40 text-sm whitespace-nowrap text-muted tabular-nums">
          {etiquetas.map((m) => (
            <span key={m.kg} className="invisible block h-0">
              {m.texto}
            </span>
          ))}
          {etiquetas.map((m) => (
            <span
              key={m.kg}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${m.y}%` }}
            >
              {m.texto}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

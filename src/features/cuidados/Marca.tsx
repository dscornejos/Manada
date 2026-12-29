"use client";

import { useOptimistic, useState, useTransition } from "react";
import { cx } from "@/components/cx";
import { marcarEvento, reabrirEvento } from "./acciones";
import { useEjecutar } from "./Avisos";
import { ConfirmarDeshacer } from "./ConfirmarDeshacer";
import type { Estado } from "./textos";

const NOMBRE_ESTADO: Record<Estado, string> = {
  pending: "Pendiente",
  done: "Hecho",
  skipped: "Omitido",
};

function Circulo({ estado }: { estado: Estado }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200",
        estado === "done" && "border-ink bg-ink text-on-primary",
        estado === "skipped" && "border-field text-muted",
        estado === "pending" && "border-field bg-surface",
      )}
    >
      {estado !== "pending" && (
        <svg viewBox="0 0 16 16" className="size-4">
          <path
            d={estado === "done" ? "m3 8.5 3 3 7-7" : "M4 8h8"}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          />
        </svg>
      )}
    </span>
  );
}

/** El círculo de cada cuidado: un toque lo marca y otro lo deshace. */
export function Marca({
  id,
  estado,
  nombre,
  puedeCambiar,
  deOtro,
}: {
  id: string;
  estado: Estado;
  /** Qué y de quién es: "Pastilla de Misha". */
  nombre: string;
  puedeCambiar: boolean;
  /** Si lo marcó otra persona, la frase que dice quién y cuándo. */
  deOtro: string | null;
}) {
  const ejecutar = useEjecutar();
  const [guardando, iniciar] = useTransition();
  const [visible, setVisible] = useOptimistic(estado);
  // null: aún no se preguntó, y la hoja no se dibuja en cada fila.
  const [preguntando, setPreguntando] = useState<boolean | null>(null);

  if (!puedeCambiar) {
    return (
      <span className="flex size-11 shrink-0 items-center justify-center">
        {/* Un círculo vacío parece un botón: a quien no puede marcar no se le muestra. */}
        {estado === "pending" ? (
          <span aria-hidden="true" className="size-2 rounded-full bg-field" />
        ) : (
          <Circulo estado={estado} />
        )}
        <span className="sr-only">{NOMBRE_ESTADO[estado]}</span>
      </span>
    );
  }

  const cambiar = () =>
    iniciar(async () => {
      setVisible(estado === "pending" ? "done" : "pending");
      await ejecutar(async () => {
        if (estado !== "pending") return reabrirEvento(id);
        const resultado = await marcarEvento({ id, estado: "done" });
        return resultado.recien ? { ...resultado, deshacer: [id] } : resultado;
      });
    });

  return (
    <>
      <button
        type="button"
        aria-disabled={guardando}
        aria-label={
          visible === "pending" ? `Marcar como hecho: ${nombre}` : `${NOMBRE_ESTADO[visible]}. Deshacer: ${nombre}`
        }
        onClick={() => {
          if (guardando) return;
          if (deOtro) setPreguntando(true);
          else cambiar();
        }}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90"
      >
        <Circulo estado={visible} />
      </button>
      {deOtro && preguntando !== null && (
        <ConfirmarDeshacer
          open={preguntando}
          detalle={deOtro}
          onClose={() => setPreguntando(false)}
          onConfirmar={cambiar}
        />
      )}
    </>
  );
}

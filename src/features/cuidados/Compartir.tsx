"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import type { Resultado } from "./acciones";
import { useEjecutar } from "./Avisos";

async function copiar(texto: string): Promise<Resultado> {
  try {
    await navigator.clipboard.writeText(texto);
    return { ok: true, mensaje: "Copiado. Ya puedes pegarlo en el grupo." };
  } catch {
    return { ok: false, mensaje: "No pudimos copiarlo. Copia la dirección de esta página." };
  }
}

/** Abre el menú de compartir del celular; donde no hay, copia el mensaje con su enlace. */
export function Compartir({ texto, ruta, children }: { texto: string; ruta: string; children: ReactNode }) {
  const ejecutar = useEjecutar();

  async function compartir() {
    const url = window.location.origin + ruta;
    if (navigator.share) {
      try {
        return await navigator.share({ text: texto, url });
      } catch (motivo) {
        // Cerrar el menú sin elegir nada no es un error.
        if ((motivo as Error).name === "AbortError") return;
      }
    }
    await ejecutar(() => copiar(`${texto} ${url}`));
  }

  return (
    <Button variant="secondary" onClick={() => void compartir()}>
      {children}
    </Button>
  );
}

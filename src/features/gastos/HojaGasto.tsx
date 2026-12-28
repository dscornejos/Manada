"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useState, type ComponentProps } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Icono } from "@/components/Icono";
import { Sheet } from "@/components/Sheet";
import { FormularioGasto } from "./FormularioGasto";

/**
 * El botón "Anotar gasto" y su hoja. Se abre con `?anotar=1`, así la barra
 * inferior y el ícono de la app llegan directo. Lo escrito se conserva al cerrarla.
 */
export function HojaGasto(props: Omit<ComponentProps<typeof FormularioGasto>, "id" | "alGuardar">) {
  const pathname = usePathname();
  const query = useSearchParams();
  const [mensaje, setMensaje] = useState<string>();
  const abierta = query.get("anotar") === "1";

  // Lee la dirección del momento: al guardar puede haber cambiado desde el último dibujo.
  const cambiar = useCallback(
    (abrir: boolean) => {
      const nueva = new URLSearchParams(window.location.search);
      if (abrir) nueva.set("anotar", "1");
      else nueva.delete("anotar");
      window.history.replaceState(null, "", nueva.size ? `${pathname}?${nueva}` : pathname);
    },
    [pathname],
  );
  const alGuardar = useCallback(
    (texto: string) => {
      setMensaje(texto);
      cambiar(false);
    },
    [cambiar],
  );

  return (
    <>
      <Button
        className="w-full"
        onClick={() => {
          setMensaje(undefined);
          cambiar(true);
        }}
      >
        <Icono nombre="mas" className="size-5" />
        Anotar gasto
      </Button>
      <FormMessage tono="ok">{mensaje}</FormMessage>
      <Sheet open={abierta} onClose={() => cambiar(false)} title="Anotar gasto">
        <FormularioGasto {...props} alGuardar={alGuardar} />
      </Sheet>
    </>
  );
}

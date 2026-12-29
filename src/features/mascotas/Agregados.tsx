"use client";

import { useEffect } from "react";
import { FormMessage } from "@/components/FormMessage";

/** Confirma lo que se agregó. Limpia la dirección para que recargar no lo repita. */
export function Agregados({ cuantos, mascota }: { cuantos: number; mascota: string }) {
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <FormMessage tono="ok">
      {`${cuantos === 1 ? "Agregaste 1 cuidado" : `Agregaste ${cuantos} cuidados`} para ${mascota}. En Hoy verás cuándo le toca.`}
    </FormMessage>
  );
}

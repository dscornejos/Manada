"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { salirDeMascota } from "./accionesPersonas";

/** `terminado`: su acceso por unos días ya acabó y solo queda en la lista de los dueños. */
export function Salir({
  petId,
  mascota,
  terminado = false,
}: {
  petId: string;
  mascota: string;
  terminado?: boolean;
}) {
  const accion = terminado ? `Salir de la lista de ${mascota}` : `Dejar de cuidar a ${mascota}`;
  const [abierta, setAbierta] = useState(false);
  const [error, setError] = useState<string>();
  const [ocupado, empezar] = useTransition();

  function salir() {
    setError(undefined);
    empezar(async () => {
      try {
        const resultado = await salirDeMascota(petId);
        if (resultado && !resultado.ok) setError(resultado.error);
      } catch (motivo) {
        unstable_rethrow(motivo);
        setError("No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.");
      }
    });
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setAbierta(true)}>
        {accion}
      </Button>
      <Sheet
        open={abierta}
        onClose={() => {
          setAbierta(false);
          setError(undefined);
        }}
        title={`¿${accion}?`}
      >
        <div className="flex flex-col gap-4">
          <p>
            {terminado
              ? "Sus dueños ya no te verán en la lista de personas."
              : `Ya no verás a ${mascota}.`}{" "}
            Lo que registraste se conserva. Para volver necesitarás otra invitación.
          </p>
          <FormMessage>{error}</FormMessage>
          <Button disabled={ocupado} onClick={salir}>
            {ocupado ? "Saliendo…" : "Sí, salir"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

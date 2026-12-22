"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { salirDeMascota } from "./accionesPersonas";

export function Salir({ petId, mascota }: { petId: string; mascota: string }) {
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
        Dejar de cuidar a {mascota}
      </Button>
      <Sheet
        open={abierta}
        onClose={() => {
          setAbierta(false);
          setError(undefined);
        }}
        title={`¿Dejar de cuidar a ${mascota}?`}
      >
        <div className="flex flex-col gap-4">
          <p>
            Ya no verás a {mascota}. Lo que registraste se conserva. Para volver necesitarás otra
            invitación.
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

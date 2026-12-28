"use client";

import { useEffect } from "react";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

/** Para las pantallas que no tienen su propio aviso de error, como Ajustes y Calendario. */
export default function ErrorGeneral({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <main role="alert" className="mx-auto max-w-md px-5 py-16">
      <EmptyState
        title="No pudimos abrir esta pantalla"
        action={<Button onClick={() => retry()}>Volver a intentar</Button>}
      >
        Revisa tu conexión e inténtalo otra vez. Lo que ya anotaste está guardado.
      </EmptyState>
    </main>
  );
}

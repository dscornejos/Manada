"use client";

import { useEffect } from "react";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

export default function ErrorDeCarga({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <div role="alert">
      <EmptyState
        title="No pudimos cargar los cuidados"
        action={<Button onClick={() => retry()}>Volver a intentar</Button>}
      >
        Revisa tu conexión e inténtalo otra vez. Lo que ya anotaste está guardado.
      </EmptyState>
    </div>
  );
}

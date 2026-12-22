"use client";

import { useEffect } from "react";
import { Button } from "@/components/Button";

export function NoSePudoCargar({
  titulo,
  error,
  retry,
}: {
  titulo: string;
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <h1>{titulo}</h1>
      <p className="text-muted">Revisa tu internet y vuelve a intentarlo.</p>
      <Button onClick={retry}>Intentar otra vez</Button>
    </div>
  );
}

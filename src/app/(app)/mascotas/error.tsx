"use client";

import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

export default function ErrorMascotas({ retry }: { error: unknown; retry: () => void }) {
  return (
    <EmptyState title="No pudimos cargar esta página" action={<Button onClick={retry}>Reintentar</Button>}>
      Revisa tu conexión y vuelve a intentarlo.
    </EmptyState>
  );
}

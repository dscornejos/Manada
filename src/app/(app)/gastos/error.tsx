"use client";

import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";

export default function ErrorGastos({ retry }: { error: Error; retry: () => void }) {
  return (
    <>
      <PageHeader title="Gastos" />
      <EmptyState title="No pudimos cargar esto" action={<Button onClick={retry}>Reintentar</Button>}>
        Revisa tu conexión y vuelve a intentarlo.
      </EmptyState>
    </>
  );
}

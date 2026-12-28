"use client";

import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";

export default function ErrorCuenta({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <PageHeader title="Borrar tu cuenta" />
      <FormMessage>No pudimos revisar tus mascotas. Revisa tu conexión y vuelve a intentarlo.</FormMessage>
      <Button onClick={() => retry()}>Reintentar</Button>
    </div>
  );
}

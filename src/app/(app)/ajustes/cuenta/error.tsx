"use client";

import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";

export default function ErrorCuenta({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader volver={{ href: "/ajustes", texto: "Volver a Ajustes" }} title="Borrar tu cuenta" />
      <FormMessage>No pudimos revisar tus mascotas. Revisa tu conexión y vuelve a intentarlo.</FormMessage>
      <Button className="self-start" onClick={() => retry()}>Reintentar</Button>
    </div>
  );
}

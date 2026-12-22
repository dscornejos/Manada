"use client";

import { useActionState } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { aceptarInvitacion, type Resultado } from "./accionesPersonas";

export function AceptarInvitacion({ codigo }: { codigo: string }) {
  const [estado, accion, uniendo] = useActionState<Resultado | null>(
    () => aceptarInvitacion(codigo),
    null,
  );

  return (
    <form action={accion} className="flex flex-col gap-4">
      <FormMessage>{estado && !estado.ok && estado.error}</FormMessage>
      <Button type="submit" disabled={uniendo}>
        {uniendo ? "Uniéndote…" : "Aceptar invitación"}
      </Button>
    </form>
  );
}

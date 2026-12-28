"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { sinPerderPantalla } from "@/lib/envio";
import { borrarGasto, type EstadoGasto } from "./actions";

export function BorrarGasto({ id }: { id: string }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, borrando] = useActionState<EstadoGasto>(
    () =>
      sinPerderPantalla(() => borrarGasto(id), {
        error: "No pudimos confirmar que se borró. Revisa tu conexión e inténtalo otra vez.",
      }),
    {},
  );

  return (
    <>
      <Button variant="quiet" className="self-start text-danger!" onClick={() => setAbierto(true)}>
        Borrar gasto
      </Button>
      <Sheet open={abierto} onClose={() => setAbierto(false)} title="¿Borrar este gasto?">
        <form action={accion} className="flex flex-col gap-4">
          <p>Se quitará de los totales. No se puede deshacer.</p>
          <FormMessage>{estado.error}</FormMessage>
          <Button type="submit" disabled={borrando}>
            {borrando ? "Borrando…" : "Sí, borrar"}
          </Button>
        </form>
      </Sheet>
    </>
  );
}

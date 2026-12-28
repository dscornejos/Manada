"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { borrarCuenta, type Estado } from "./actions";
import { PALABRA } from "./logica";

export function BorrarCuenta() {
  const [abierta, setAbierta] = useState(false);
  const [texto, setTexto] = useState("");
  const [estado, enviar, ocupado] = useActionState<Estado, FormData>(borrarCuenta, {});

  return (
    <>
      <Button variant="quiet" className="text-danger!" onClick={() => setAbierta(true)}>
        Borrar mi cuenta
      </Button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} title="¿Borrar tu cuenta?">
        <form action={enviar} className="flex flex-col gap-4">
          <p>No se puede deshacer.</p>
          <Field
            label={`Escribe ${PALABRA} para confirmar`}
            name="confirmacion"
            autoComplete="off"
            autoCapitalize="characters"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            error={estado.campo}
          />
          <FormMessage>{estado.error}</FormMessage>
          <Button type="submit" className="bg-danger! hover:bg-danger/90!" disabled={ocupado}>
            {ocupado ? "Borrando tu cuenta…" : "Sí, borrar mi cuenta"}
          </Button>
        </form>
      </Sheet>
    </>
  );
}

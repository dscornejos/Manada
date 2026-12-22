"use client";

import { useActionState } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { guardarHora, type EstadoHora } from "./actions";

export function FormularioHora({ hora, zona }: { hora: string; zona: string }) {
  const [estado, accion, guardando] = useActionState<EstadoHora, FormData>(guardarHora, {});

  return (
    <form action={accion} className="flex flex-col gap-4">
      <Field
        label="Hora del aviso"
        name="hora"
        type="time"
        required
        hint={`Según la hora de ${zona}. Si el cuidado tiene su propia hora, ese día te avisamos a esa hora.`}
        defaultValue={estado.valor ?? hora}
        error={estado.error}
      />
      {estado.ok && <FormMessage tono="ok">Hora guardada.</FormMessage>}
      <Button type="submit" variant="secondary" disabled={guardando}>
        {guardando ? "Guardando…" : "Guardar hora"}
      </Button>
    </form>
  );
}

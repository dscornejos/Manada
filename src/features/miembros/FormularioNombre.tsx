"use client";

import { useActionState } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { guardarNombre, guardarNombreYSeguir, type EstadoNombre } from "./actions";

export function FormularioNombre({
  nombre = "",
  next,
}: {
  nombre?: string;
  /** Si se indica, continúa a esa ruta después de guardar. */
  next?: string;
}) {
  const [estado, accion, guardando] = useActionState<EstadoNombre, FormData>(
    next ? guardarNombreYSeguir : guardarNombre,
    {},
  );

  return (
    <form action={accion} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <Field
        label="Tu nombre"
        name="nombre"
        hint="Así te verá tu familia cuando anotes un cuidado."
        autoComplete="given-name"
        maxLength={80}
        required
        defaultValue={estado.valor ?? nombre}
        error={estado.error}
      />
      {estado.ok && <FormMessage tono="ok">Nombre guardado.</FormMessage>}
      <Button type="submit" disabled={guardando} variant={next ? "primary" : "secondary"}>
        {guardando ? "Guardando…" : next ? "Guardar y continuar" : "Guardar nombre"}
      </Button>
    </form>
  );
}

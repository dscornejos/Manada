"use client";

import { BarraAccion } from "@/components/BarraAccion";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { guardarPeso } from "./actions";
import type { Peso } from "./modelo";
import { useFormulario } from "./useFormulario";

export function FormularioPeso({ petId, peso, hoy }: { petId: string; peso?: Peso; hoy: string }) {
  const { estado, enviando, props, listo } = useFormulario(
    (datos) => guardarPeso(petId, peso?.id ?? null, datos),
    { vaciarAlGuardar: !peso },
  );
  const errores = estado.errores ?? {};
  const ocupado = enviando || (peso !== undefined && estado.ok === true);

  return (
    <form {...props} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Peso en kilos"
          name="kg"
          inputMode="decimal"
          required
          autoComplete="off"
          defaultValue={peso ? String(peso.kg).replace(".", ",") : ""}
          error={errores.kg}
        />
        <Field
          label="Fecha"
          name="weighed_on"
          type="date"
          required
          max={hoy}
          defaultValue={peso?.weighed_on ?? hoy}
          error={errores.weighed_on}
        />
      </div>
      <FormMessage>{estado.mensaje}</FormMessage>
      {estado.ok && !peso && <FormMessage tono="ok">Peso anotado.</FormMessage>}
      {peso ? (
        <BarraAccion>
          <Button type="submit" className="flex-1 lg:flex-none" disabled={!listo || ocupado}>
            {ocupado ? "Guardando…" : "Guardar cambios"}
          </Button>
        </BarraAccion>
      ) : (
        <Button type="submit" disabled={!listo || ocupado}>
          {ocupado ? "Guardando…" : "Anotar peso"}
        </Button>
      )}
    </form>
  );
}

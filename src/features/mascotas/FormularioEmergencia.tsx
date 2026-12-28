"use client";

import { BarraAccion } from "@/components/BarraAccion";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { guardarEmergencia } from "./accionesEmergencia";
import type { Emergencia } from "./emergencia";
import { useFormulario } from "./useFormulario";

export function FormularioEmergencia({ petId, ficha }: { petId: string; ficha: Emergencia }) {
  const { estado, enviando, props, listo } = useFormulario((datos) =>
    guardarEmergencia(petId, datos),
  );
  const errores = estado.errores ?? {};
  const ocupado = enviando || estado.ok === true;

  return (
    <form {...props} className="flex flex-col gap-8">
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-lg font-semibold">Veterinario</legend>
        <Field
          label="Nombre del veterinario (opcional)"
          name="vet_name"
          maxLength={80}
          autoComplete="off"
          defaultValue={ficha.vet_name ?? ""}
          error={errores.vet_name}
        />
        <Field
          label="Teléfono del veterinario"
          name="vet_phone"
          type="tel"
          maxLength={25}
          autoComplete="off"
          defaultValue={ficha.vet_phone ?? ""}
          error={errores.vet_phone}
        />
      </fieldset>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-lg font-semibold">Clínica de 24 horas</legend>
        <Field
          label="Nombre de la clínica (opcional)"
          name="clinic_name"
          maxLength={80}
          autoComplete="off"
          defaultValue={ficha.clinic_name ?? ""}
          error={errores.clinic_name}
        />
        <Field
          label="Teléfono de la clínica"
          name="clinic_phone"
          type="tel"
          maxLength={25}
          autoComplete="off"
          hint="Confirma que atienda de noche y los feriados."
          defaultValue={ficha.clinic_phone ?? ""}
          error={errores.clinic_phone}
        />
        <Field
          label="Dirección de la clínica (opcional)"
          name="clinic_address"
          maxLength={200}
          autoComplete="off"
          defaultValue={ficha.clinic_address ?? ""}
          error={errores.clinic_address}
        />
      </fieldset>
      <FormMessage>
        {estado.mensaje ?? (estado.errores ? "Revisa los campos marcados." : undefined)}
      </FormMessage>
      <BarraAccion>
        <Button type="submit" className="flex-1 lg:flex-none" disabled={!listo || ocupado}>
          {ocupado ? "Guardando…" : "Guardar ficha"}
        </Button>
      </BarraAccion>
    </form>
  );
}

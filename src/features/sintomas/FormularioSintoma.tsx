"use client";

import { useState, type ReactNode } from "react";
import { BarraAccion } from "@/components/BarraAccion";
import { Button } from "@/components/Button";
import { Field, TextareaField } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { Pastilla } from "@/components/Pastilla";
import { archivoElegido, quitarSubido, subirArchivo } from "@/features/mascotas/archivos";
import { useFormulario } from "@/features/mascotas/useFormulario";
import { guardarSintoma } from "./actions";
import { TIPOS_SINTOMA, type Sintoma, type TipoSintoma } from "./modelo";

function Opciones({ titulo, error, children }: { titulo: string; error?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{titulo}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function FormularioSintoma({
  mascotas,
  elegida,
  sintoma,
  ahora,
}: {
  mascotas: { id: string; nombre: string }[];
  /** La mascota ya decidida; sin ella, se pregunta. */
  elegida?: string;
  sintoma?: Sintoma;
  /** Día y hora de quien anota, "YYYY-MM-DD" y "HH:MM". */
  ahora: { dia: string; hora: string };
}) {
  const [tipo, setTipo] = useState<TipoSintoma | undefined>(sintoma?.kind);
  const [hora, setHora] = useState(sintoma ? (sintoma.occurred_at?.slice(0, 5) ?? "") : ahora.hora);
  const { estado, enviando, props, listo } = useFormulario(async (datos) => {
    const petId = elegida ?? String(datos.get("pet_id") ?? "");
    if (!petId) return { errores: { pet_id: "Elige una mascota." } };
    if (!datos.get("kind")) return { errores: { kind: "Elige qué pasó." } };
    const archivo = archivoElegido(datos, "foto");
    const ruta = archivo ? await subirArchivo(petId, archivo) : null;
    if (ruta) datos.set("photo_path", ruta);
    const resultado = await guardarSintoma(petId, sintoma?.id ?? null, datos);
    if (ruta && !resultado.ok) await quitarSubido(ruta);
    return resultado;
  });
  const errores = estado.errores ?? {};
  const ocupado = enviando || estado.ok === true;

  return (
    <form {...props} className="flex flex-col gap-5">
      {!elegida && (
        <Opciones titulo="¿A quién le pasó?" error={errores.pet_id}>
          {mascotas.map((m) => (
            <Pastilla key={m.id} name="pet_id" value={m.id}>
              {m.nombre}
            </Pastilla>
          ))}
        </Opciones>
      )}
      <Opciones titulo="¿Qué pasó?" error={errores.kind}>
        {Object.entries(TIPOS_SINTOMA).map(([valor, texto]) => (
          <Pastilla
            key={valor}
            name="kind"
            value={valor}
            checked={tipo === valor}
            onChange={() => setTipo(valor as TipoSintoma)}
          >
            {texto}
          </Pastilla>
        ))}
      </Opciones>
      {tipo === "other" && (
        <Field
          label="Cuéntalo en pocas palabras"
          name="title"
          hint="Por ejemplo: estornudos, ojo rojo."
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={sintoma?.title ?? ""}
          error={errores.title}
        />
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] items-start gap-3">
        <Field
          label="Fecha"
          name="occurred_on"
          type="date"
          required
          max={ahora.dia}
          defaultValue={sintoma?.occurred_on ?? ahora.dia}
          onChange={(e) => {
            // La hora propuesta es la de ahora: en otro día sería un dato inventado.
            if (!sintoma && e.target.value !== ahora.dia && hora === ahora.hora) setHora("");
          }}
          error={errores.occurred_on}
        />
        <Field
          label="Hora (opcional)"
          name="occurred_at"
          type="time"
          value={hora}
          onChange={(e) => setHora(e.target.value)}
          error={errores.occurred_at}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Field
          label={sintoma?.photo_path ? "Cambiar foto (opcional)" : "Foto (opcional)"}
          name="foto"
          type="file"
          hint="Le sirve al veterinario para ver cómo era."
          accept="image/jpeg,image/png,image/webp"
          className="py-2"
        />
        {sintoma?.photo_path && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="quitar_foto" className="size-5 accent-primary" />
            Quitar la foto actual
          </label>
        )}
      </div>
      <TextareaField
        label="Nota (opcional)"
        name="note"
        hint="Qué comió antes, cuánto duró o si hubo sangre."
        maxLength={1000}
        defaultValue={sintoma?.note ?? ""}
        error={errores.note}
      />
      <FormMessage>
        {estado.mensaje ?? (estado.errores ? "Revisa los campos marcados." : undefined)}
      </FormMessage>
      <BarraAccion>
        <Button type="submit" className="flex-1 lg:flex-none" disabled={!listo || ocupado}>
          {ocupado ? "Guardando…" : sintoma ? "Guardar cambios" : "Anotar síntoma"}
        </Button>
      </BarraAccion>
    </form>
  );
}

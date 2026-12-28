"use client";

import { BarraAccion } from "@/components/BarraAccion";
import { Button } from "@/components/Button";
import { Field, SelectField, TextareaField } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { guardarRegistro } from "./actions";
import { archivoElegido, quitarSubido, subirArchivo } from "./archivos";
import { TIPOS_SALUD, type RegistroSalud } from "./modelo";
import { useFormulario } from "./useFormulario";

export function FormularioRegistro({
  petId,
  registro,
  hoy,
}: {
  petId: string;
  registro?: RegistroSalud;
  hoy: string;
}) {
  const { estado, enviando, props, listo } = useFormulario(async (datos) => {
    const archivo = archivoElegido(datos, "adjunto");
    const ruta = archivo ? await subirArchivo(petId, archivo) : null;
    if (ruta) datos.set("attachment_path", ruta);
    const resultado = await guardarRegistro(petId, registro?.id ?? null, datos);
    if (ruta && !resultado.ok) await quitarSubido(ruta);
    return resultado;
  });
  const errores = estado.errores ?? {};
  const ocupado = enviando || estado.ok === true;

  return (
    <form {...props} className="flex flex-col gap-5">
      <SelectField
        label="Tipo"
        name="kind"
        defaultValue={registro?.kind ?? "vaccine"}
        error={errores.kind}
      >
        {Object.entries(TIPOS_SALUD).map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </SelectField>
      <Field
        label="De qué se trata"
        name="title"
        hint="Por ejemplo: antirrábica, alergia al pollo, control anual."
        required
        maxLength={120}
        autoComplete="off"
        defaultValue={registro?.title}
        error={errores.title}
      />
      <Field
        label="Fecha (opcional)"
        name="occurred_on"
        type="date"
        max={hoy}
        defaultValue={registro?.occurred_on ?? ""}
        error={errores.occurred_on}
      />
      <TextareaField
        label="Nota (opcional)"
        name="note"
        maxLength={2000}
        defaultValue={registro?.note ?? ""}
        error={errores.note}
      />
      <div className="flex flex-col gap-2">
        <Field
          label={registro?.attachment_path ? "Cambiar adjunto (opcional)" : "Adjunto (opcional)"}
          name="adjunto"
          type="file"
          hint="Una foto o un PDF de hasta 10 MB, como la cartilla o una receta."
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="py-2"
        />
        {registro?.attachment_path && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="quitar_adjunto" className="size-5 accent-primary" />
            Quitar el adjunto actual
          </label>
        )}
      </div>
      <FormMessage>
        {estado.mensaje ?? (estado.errores ? "Revisa los campos marcados." : undefined)}
      </FormMessage>
      <BarraAccion>
        <Button type="submit" className="flex-1 lg:flex-none" disabled={!listo || ocupado}>
          {ocupado ? "Guardando…" : registro ? "Guardar cambios" : "Agregar registro"}
        </Button>
      </BarraAccion>
    </form>
  );
}

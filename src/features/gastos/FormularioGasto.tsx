"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Field, SelectField, TextareaField } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { guardarGasto, type EstadoGasto } from "./actions";
import type { Miembro } from "./datos";
import { CATEGORIAS } from "./logica";

export type ValoresGasto = {
  mascota: string;
  monto: string;
  categoria: string;
  fecha: string;
  pagador: string;
  nota: string;
};

export function FormularioGasto({
  id = null,
  mascotas,
  inicial,
  yo,
  hoy,
  alGuardar,
}: {
  id?: string | null;
  mascotas: { id: string; nombre: string; pagadores: Miembro[] }[];
  inicial: ValoresGasto;
  yo: string;
  hoy: string;
  /** Recibe el aviso de lo que se guardó; sin esto, se muestra en el formulario. */
  alGuardar?: (mensaje: string) => void;
}) {
  const [estado, accion, guardando] = useActionState<EstadoGasto, FormData>(
    guardarGasto.bind(null, id),
    {},
  );
  const [mascota, setMascota] = useState(inicial.mascota);
  const [pagador, setPagador] = useState(inicial.pagador);
  // Al filtrar la lista por otra mascota, el formulario la sigue sin perder lo escrito.
  const [filtrada, setFiltrada] = useState(inicial.mascota);
  if (filtrada !== inicial.mascota) {
    setFiltrada(inicial.mascota);
    elegir(inicial.mascota);
  }

  function elegir(nueva: string) {
    setMascota(nueva);
    const hay = mascotas.find((m) => m.id === nueva)?.pagadores;
    if (!hay?.some((p) => p.id === pagador)) setPagador(yo);
  }

  const pagadores = mascotas.find((m) => m.id === mascota)?.pagadores ?? [];
  const errores = estado.errores ?? {};
  // Al guardar uno nuevo, estos campos se vuelven a crear vacíos para anotar otro.
  const vez = estado.guardados ?? 0;
  const { guardado } = estado;
  useEffect(() => {
    if (vez && guardado) alGuardar?.(guardado);
  }, [vez, guardado, alGuardar]);

  return (
    <form
      action={accion}
      // Enviar a mano evita que React vacíe el formulario: lo escrito se conserva ante un error.
      onSubmit={(evento) => {
        evento.preventDefault();
        const datos = new FormData(evento.currentTarget);
        startTransition(() => accion(datos));
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <Field
        key={`monto-${vez}`}
        label="Monto en soles"
        name="monto"
        inputMode="decimal"
        placeholder="0.00"
        className="min-h-16 font-heading text-3xl! font-bold tabular-nums"
        autoComplete="off"
        required
        defaultValue={inicial.monto}
        error={errores.monto}
      />
      {id ? (
        <input type="hidden" name="mascota" value={mascota} />
      ) : (
        <fieldset>
          <legend className="mb-2 font-semibold">Mascota</legend>
          <div className="flex flex-wrap gap-2">
            {mascotas.map((m) => (
              <label
                key={m.id}
                className="flex min-h-12 max-w-full cursor-pointer items-center gap-3 rounded-input border border-field bg-surface px-3 has-checked:border-2 has-checked:border-ink has-checked:font-bold"
              >
                <input
                  type="radio"
                  name="mascota"
                  value={m.id}
                  checked={mascota === m.id}
                  onChange={() => elegir(m.id)}
                  className="size-4 shrink-0 accent-primary"
                />
                <span className="min-w-0 break-words">{m.nombre}</span>
              </label>
            ))}
          </div>
          {errores.mascota && (
            <p role="alert" className="mt-1 text-sm font-semibold text-danger">
              {errores.mascota}
            </p>
          )}
        </fieldset>
      )}
      <SelectField
        key={`categoria-${vez}`}
        label="Categoría"
        name="categoria"
        required
        defaultValue={inicial.categoria}
        error={errores.categoria}
      >
        <option value="" disabled>
          Elige una categoría
        </option>
        {Object.entries(CATEGORIAS).map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </SelectField>
      <Field
        key={`fecha-${vez}`}
        label="Fecha"
        name="fecha"
        type="date"
        required
        min="2000-01-01"
        max={hoy}
        defaultValue={inicial.fecha}
        error={errores.fecha}
      />
      <SelectField
        label="Quién pagó"
        name="pagador"
        value={pagador}
        onChange={(e) => setPagador(e.target.value)}
        error={errores.pagador}
      >
        {pagadores.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nombre}
          </option>
        ))}
      </SelectField>
      <TextareaField
        key={`nota-${vez}`}
        label="Nota (opcional)"
        name="nota"
        rows={3}
        maxLength={500}
        defaultValue={inicial.nota}
        error={errores.nota}
      />
      <FormMessage>{estado.error}</FormMessage>
      {!alGuardar && <FormMessage tono="ok">{guardado}</FormMessage>}
      <Button type="submit" disabled={guardando}>
        {guardando ? "Guardando…" : id ? "Guardar cambios" : "Guardar gasto"}
      </Button>
      {id && (
        <ButtonLink href="/gastos" variant="quiet">
          Cancelar
        </ButtonLink>
      )}
    </form>
  );
}

"use client";

import { startTransition, useActionState, useState } from "react";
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
}: {
  id?: string | null;
  mascotas: { id: string; nombre: string; pagadores: Miembro[] }[];
  inicial: ValoresGasto;
  yo: string;
  hoy: string;
}) {
  const [estado, accion, guardando] = useActionState<EstadoGasto, FormData>(
    guardarGasto.bind(null, id),
    {},
  );
  const [mascota, setMascota] = useState(inicial.mascota);
  const [pagador, setPagador] = useState(inicial.pagador);
  const pagadores = mascotas.find((m) => m.id === mascota)?.pagadores ?? [];
  const errores = estado.errores ?? {};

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
      {id ? (
        <input type="hidden" name="mascota" value={mascota} />
      ) : (
        <SelectField
          label="Mascota"
          name="mascota"
          value={mascota}
          error={errores.mascota}
          onChange={(e) => {
            const nueva = e.target.value;
            setMascota(nueva);
            const hay = mascotas.find((m) => m.id === nueva)?.pagadores;
            if (!hay?.some((p) => p.id === pagador)) setPagador(yo);
          }}
        >
          {mascotas.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </SelectField>
      )}
      <Field
        label="Monto en soles"
        name="monto"
        inputMode="decimal"
        autoComplete="off"
        required
        defaultValue={inicial.monto}
        error={errores.monto}
      />
      <SelectField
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
        label="Nota (opcional)"
        name="nota"
        rows={3}
        maxLength={500}
        defaultValue={inicial.nota}
        error={errores.nota}
      />
      <FormMessage>{estado.error}</FormMessage>
      <Button type="submit" disabled={guardando}>
        {guardando ? "Guardando…" : id ? "Guardar cambios" : "Guardar gasto"}
      </Button>
      <ButtonLink href="/gastos" variant="quiet">
        Cancelar
      </ButtonLink>
    </form>
  );
}

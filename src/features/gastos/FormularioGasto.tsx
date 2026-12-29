"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { BarraAccion } from "@/components/BarraAccion";
import { Button, ButtonLink } from "@/components/Button";
import { Field, SelectField, TextareaField } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { Pastilla } from "@/components/Pastilla";
import { sinPerderPantalla } from "@/lib/envio";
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
    (anterior, datos) =>
      sinPerderPantalla(() => guardarGasto(id, anterior, datos), {
        guardados: anterior.guardados,
        error:
          "No pudimos confirmar que se guardó. Revisa tu conexión y mira la lista antes de intentarlo otra vez.",
      }),
    {},
  );
  const [mascota, setMascota] = useState(inicial.mascota);
  const [pagador, setPagador] = useState(inicial.pagador);
  // Al filtrar la lista por otra mascota, el formulario la sigue sin perder lo escrito.
  const [filtrada, setFiltrada] = useState(inicial.mascota);
  if (filtrada !== inicial.mascota) {
    setFiltrada(inicial.mascota);
    // Al volver a "Todas" no se pierde la que ya estaba elegida.
    if (inicial.mascota) elegir(inicial.mascota);
  }

  function elegir(nueva: string) {
    setMascota(nueva);
    const hay = mascotas.find((m) => m.id === nueva)?.pagadores;
    if (!hay?.some((p) => p.id === pagador)) setPagador(yo);
  }

  // Lleva el foco al primer campo con error: puede haber quedado fuera de la pantalla.
  const formulario = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!estado.errores) return;
    formulario.current
      ?.querySelector<HTMLElement>("[aria-invalid=true], [data-error] input")
      ?.focus();
  }, [estado]);

  const pagadores =
    mascotas.find((m) => m.id === mascota)?.pagadores ??
    // Mientras no se elige mascota, solo consta quien anota.
    mascotas[0].pagadores.filter((p) => p.id === yo);
  const errores = estado.errores ?? {};
  // Al guardar uno nuevo, estos campos se vuelven a crear vacíos para anotar otro.
  const vez = estado.guardados ?? 0;

  return (
    <form
      ref={formulario}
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
        <fieldset data-error={errores.mascota ? "" : undefined}>
          <legend className="mb-2 font-semibold">Mascota</legend>
          <div className="flex flex-wrap gap-2">
            {mascotas.map((m) => (
              <Pastilla
                key={m.id}
                name="mascota"
                value={m.id}
                checked={mascota === m.id}
                onChange={() => elegir(m.id)}
              >
                {m.nombre}
              </Pastilla>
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
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] items-start gap-3">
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
      </div>
      <TextareaField
        key={`nota-${vez}`}
        label="Nota (opcional)"
        name="nota"
        rows={2}
        maxLength={500}
        defaultValue={inicial.nota}
        error={errores.nota}
      />
      <FormMessage>{estado.error}</FormMessage>
      <FormMessage tono="ok">{estado.guardado}</FormMessage>
      {id ? (
        <BarraAccion>
          <Button type="submit" className="flex-1 lg:flex-none" disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar cambios"}
          </Button>
          <ButtonLink href="/gastos" variant="secondary">
            Cancelar
          </ButtonLink>
        </BarraAccion>
      ) : (
        <Button type="submit" disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar gasto"}
        </Button>
      )}
    </form>
  );
}

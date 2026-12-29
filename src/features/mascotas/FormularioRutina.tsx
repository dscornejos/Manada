"use client";

import { useState } from "react";
import { BarraAccion } from "@/components/BarraAccion";
import { Button, ButtonLink } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { Icono } from "@/components/Icono";
import { guardarRutina } from "./accionesRutina";
import { campoHora, OTRO, textoEmpezar, type CuidadoDiario } from "./rutina";
import { useFormulario } from "./useFormulario";

export function FormularioRutina({
  petId,
  cuidados,
  alta,
}: {
  petId: string;
  cuidados: (CuidadoDiario & { puesto: boolean })[];
  /** Viene de agregar la mascota: después siguen los cuidados sugeridos. */
  alta: boolean;
}) {
  const { estado, enviando, props, listo } = useFormulario((datos) => guardarRutina(petId, alta, datos));
  const [elegidas, setElegidas] = useState(() =>
    cuidados.filter((c) => c.marcado && !c.puesto).map((c) => c.clave),
  );
  const errores = estado.errores ?? {};
  const ocupado = enviando || estado.ok === true;
  const conOtro = elegidas.includes(OTRO);

  const cambiar = (clave: string, marcada: boolean) =>
    setElegidas((antes) => (marcada ? [...antes, clave] : antes.filter((c) => c !== clave)));

  return (
    <form {...props} className="flex flex-col gap-4">
      <ul className="divide-y divide-line overflow-clip rounded-list bg-surface">
        {cuidados.map((c) => {
          const marcada = elegidas.includes(c.clave);
          const error = errores[campoHora(c.clave)];
          if (c.puesto) {
            return (
              <li key={c.clave} className="flex min-h-17 items-center px-4 py-2 text-muted">
                {c.titulo}: ya está en su calendario
              </li>
            );
          }
          return (
            <li key={c.clave} className="px-4 py-2">
              <div className="flex min-h-13 flex-wrap items-center gap-x-3 gap-y-1">
                <label className="flex min-h-11 min-w-0 flex-1 basis-40 cursor-pointer items-center gap-3 font-semibold">
                  <Interruptor clave={c.clave} marcada={marcada} onChange={cambiar} />
                  <span className="min-w-0 break-words">{c.titulo}</span>
                </label>
                {marcada && (
                  <input
                    type="time"
                    name={campoHora(c.clave)}
                    aria-label={`Hora de ${c.titulo.toLocaleLowerCase("es-PE")}`}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `error-${c.clave}` : undefined}
                    defaultValue={c.hora}
                    className="min-h-11 rounded-input border border-field bg-surface px-2 text-base aria-invalid:border-2 aria-invalid:border-danger"
                  />
                )}
              </div>
              {error && (
                <p id={`error-${c.clave}`} role="alert" className="text-sm font-semibold text-danger">
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {conOtro ? (
        <div className="flex flex-col gap-3 rounded-list bg-surface p-4">
          <input type="hidden" name="rutina" value={OTRO} />
          <Field label="Qué hay que hacer" name={OTRO} maxLength={120} autoFocus error={errores[OTRO]} />
          <Field label="A qué hora" name={campoHora(OTRO)} type="time" defaultValue="09:00" error={errores[campoHora(OTRO)]} />
          <Button variant="quiet" className="self-start px-0!" onClick={() => cambiar(OTRO, false)}>
            Quitar este cuidado
          </Button>
        </div>
      ) : (
        <Button variant="quiet" className="no-underline!" onClick={() => cambiar(OTRO, true)}>
          <Icono nombre="mas" className="size-5" />
          Otro cuidado diario
        </Button>
      )}

      <BarraAccion>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <FormMessage>
            {estado.mensaje ?? (estado.errores ? "Revisa lo que está marcado en rojo." : undefined)}
          </FormMessage>
          <Button type="submit" disabled={!listo || ocupado || elegidas.length === 0}>
            {ocupado ? "Guardando…" : textoEmpezar(elegidas.length)}
          </Button>
          <ButtonLink
            variant="quiet"
            href={alta ? `/mascotas/${petId}/plantillas?alta=1` : `/mascotas/${petId}`}
          >
            Lo hago después
          </ButtonLink>
        </div>
      </BarraAccion>
    </form>
  );
}

/** Una casilla con forma de interruptor: funciona con teclado y la leen los lectores de pantalla. */
function Interruptor({
  clave,
  marcada,
  onChange,
}: {
  clave: string;
  marcada: boolean;
  onChange: (clave: string, marcada: boolean) => void;
}) {
  return (
    <span className="relative inline-flex h-8 w-13 shrink-0 items-center rounded-full border-2 border-field bg-surface transition-colors has-checked:border-ink has-checked:bg-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-collar-azul">
      <input
        type="checkbox"
        role="switch"
        name="rutina"
        value={clave}
        checked={marcada}
        onChange={(e) => onChange(clave, e.target.checked)}
        className="peer absolute inset-0 cursor-pointer opacity-0"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none ml-1 size-5 rounded-full bg-field transition-transform peer-checked:translate-x-5 peer-checked:bg-surface"
      />
    </span>
  );
}

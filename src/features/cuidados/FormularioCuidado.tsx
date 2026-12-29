"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { BarraAccion } from "@/components/BarraAccion";
import { Button, ButtonLink } from "@/components/Button";
import { CollarHeader, type CollarColor } from "@/components/Collar";
import { Field, SelectField, TextareaField } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { Pastilla } from "@/components/Pastilla";
import { guardarPlan } from "./acciones";
import { MAXIMO_AVISOS, MAXIMO_HORAS } from "./esquema";
import { ETIQUETA_TIPO, type TipoCuidado, type UnidadRepeticion } from "./plantillas";
import { describirAvisos } from "./textos";

export type ValoresPlan = {
  pet_id: string;
  kind: TipoCuidado | "";
  title: string;
  note: string;
  starts_on: string;
  times: string[];
  repite: "no" | "si";
  repeat_every: string;
  repeat_unit: UnidadRepeticion;
  repeat_from: "scheduled" | "completed";
  ends_on: string;
  remind_days_before: number[];
  assigned_to: string;
};

type MascotaDelFormulario = {
  id: string;
  nombre: string;
  color: CollarColor;
  fotoUrl: string | null;
  cuidadores: { id: string; nombre: string }[];
};

const AVISOS = [0, 1, 2, 7, 15];

const UNIDADES: Record<UnidadRepeticion, [uno: string, varios: string]> = {
  day: ["día", "días"],
  week: ["semana", "semanas"],
  month: ["mes", "meses"],
  year: ["año", "años"],
};

function Grupo({
  titulo,
  ayuda,
  error,
  children,
}: {
  titulo: string;
  ayuda?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1" data-error={error ? "" : undefined}>
      <legend className="mb-1 font-semibold">{titulo}</legend>
      {ayuda && <p className="mb-1 text-sm text-muted">{ayuda}</p>}
      {children}
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Opcion({
  type,
  name,
  value,
  checked,
  disabled,
  onChange,
  children,
}: {
  type: "radio" | "checkbox";
  name: string;
  value: string | number;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed has-disabled:text-muted">
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="size-5 shrink-0 accent-primary"
      />
      <span>{children}</span>
    </label>
  );
}

export function FormularioCuidado({
  planId = null,
  inicial,
  mascotas,
  cancelar,
  volverAlDia = false,
}: {
  /** null para crear. */
  planId?: string | null;
  inicial: ValoresPlan;
  mascotas: MascotaDelFormulario[];
  cancelar: string;
  /** Al crear, muestra el calendario en la fecha del cuidado. */
  volverAlDia?: boolean;
}) {
  const [estado, accion, guardando] = useActionState(guardarPlan.bind(null, planId), {});
  const [v, setV] = useState(inicial);
  const formulario = useRef<HTMLFormElement>(null);
  const errores = estado.errores ?? {};

  const cambiar = (cambios: Partial<ValoresPlan>) => setV((antes) => ({ ...antes, ...cambios }));

  // Lleva el foco al primer campo con error.
  useEffect(() => {
    if (!estado.errores) return;
    const campo = formulario.current?.querySelector<HTMLElement>(
      "[aria-invalid=true], [data-error] input",
    );
    campo?.focus();
  }, [estado]);

  const fija = mascotas.find((m) => m.id === inicial.pet_id);
  const cuidadores = mascotas.find((m) => m.id === v.pet_id)?.cuidadores ?? [];
  const repite = v.repite === "si";
  const horas = v.times.length ? v.times : [""];
  const ponerHora = (indice: number, hora: string) =>
    cambiar({ times: horas.map((h, i) => (i === indice ? hora : h)) });
  // Conserva los avisos que ya tenía el plan, aunque no estén entre los sugeridos.
  const avisos = [...new Set([...AVISOS, ...inicial.remind_days_before])].sort((a, b) => a - b);

  return (
    <form
      ref={formulario}
      noValidate
      // Sin `action`: React vaciaría el formulario al terminar y se perdería lo escrito.
      onSubmit={(evento) => {
        evento.preventDefault();
        const datos = new FormData(evento.currentTarget);
        if (!guardando) startTransition(() => accion(datos));
      }}
      className="flex flex-col gap-6"
    >
      {volverAlDia && <input type="hidden" name="volver" value="calendario" />}
      {!planId &&
        (fija ? (
          <div>
            <input type="hidden" name="pet_id" value={fija.id} />
            <CollarHeader {...fija} />
          </div>
        ) : (
          <Grupo titulo="¿Para quién es?" error={errores.pet_id}>
            <div className="flex flex-wrap gap-2">
              {mascotas.map((m) => (
                <Pastilla
                  key={m.id}
                  name="pet_id"
                  value={m.id}
                  checked={v.pet_id === m.id}
                  onChange={() => cambiar({ pet_id: m.id, assigned_to: "" })}
                >
                  {m.nombre}
                </Pastilla>
              ))}
            </div>
          </Grupo>
        ))}

      <SelectField
        label="Tipo de cuidado"
        name="kind"
        value={v.kind}
        onChange={(e) => {
          const kind = e.target.value as TipoCuidado | "";
          const nombreDeTipo = v.kind !== "" && v.title === ETIQUETA_TIPO[v.kind];
          // Propone el nombre, sin pisar lo que la persona escribió.
          const proponer = kind !== "" && kind !== "other" && (v.title.trim() === "" || nombreDeTipo);
          cambiar({ kind, ...(proponer && { title: ETIQUETA_TIPO[kind] }) });
        }}
        error={errores.kind}
        required
      >
        <option value="">Elige un tipo</option>
        {Object.entries(ETIQUETA_TIPO).map(([valor, nombre]) => (
          <option key={valor} value={valor}>
            {nombre}
          </option>
        ))}
      </SelectField>

      <Field
        label="Qué hay que hacer"
        name="title"
        value={v.title}
        onChange={(e) => cambiar({ title: e.target.value })}
        maxLength={120}
        autoComplete="off"
        hint="Por ejemplo: pastilla para el corazón."
        error={errores.title}
        required
      />

      <Grupo titulo="¿Se repite?">
        <Opcion
          type="radio"
          name="repite"
          value="no"
          checked={!repite}
          onChange={() => cambiar({ repite: "no", repeat_from: "scheduled" })}
        >
          No, es una sola vez
        </Opcion>
        <Opcion type="radio" name="repite" value="si" checked={repite} onChange={() => cambiar({ repite: "si" })}>
          Sí, se repite
        </Opcion>
      </Grupo>

      {repite && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] items-end gap-3">
          <Field
            label="Cada"
            name="repeat_every"
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            value={v.repeat_every}
            onChange={(e) => cambiar({ repeat_every: e.target.value })}
            error={errores.repeat_every}
            required
          />
          <SelectField
            label="Unidad"
            name="repeat_unit"
            value={v.repeat_unit}
            onChange={(e) => cambiar({ repeat_unit: e.target.value as UnidadRepeticion })}
          >
            {Object.entries(UNIDADES).map(([valor, [uno, varios]]) => (
              <option key={valor} value={valor}>
                {v.repeat_every === "1" ? uno : varios}
              </option>
            ))}
          </SelectField>
        </div>
      )}

      <Field
        label={repite ? "Primera fecha" : "Fecha"}
        name="starts_on"
        type="date"
        min="2000-01-01"
        max="2100-12-31"
        value={v.starts_on}
        onChange={(e) => cambiar({ starts_on: e.target.value })}
        error={errores.starts_on}
        required
      />

      <Grupo
        titulo="Horas"
        ayuda="Opcional. Déjala vacía si da igual a qué hora."
        error={errores.times}
      >
        <ul className="flex flex-col gap-2">
          {horas.map((hora, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <input
                type="time"
                name="times"
                aria-label={horas.length > 1 ? `Hora ${i + 1}` : "Hora"}
                value={hora}
                onChange={(e) => ponerHora(i, e.target.value)}
                className="min-h-12 w-[10rem] max-w-full rounded-input border border-field bg-surface px-3 text-base"
              />
              {(horas.length > 1 || hora) && (
                <Button
                  variant="quiet"
                  aria-label={horas.length > 1 ? `Quitar hora ${i + 1}` : "Quitar hora"}
                  onClick={() => cambiar({ times: horas.filter((_, j) => j !== i) })}
                >
                  Quitar
                </Button>
              )}
            </li>
          ))}
        </ul>
        {v.repeat_from !== "completed" && horas.length < MAXIMO_HORAS && horas.at(-1) !== "" && (
          <Button variant="quiet" className="self-start px-0!" onClick={() => cambiar({ times: [...horas, ""] })}>
            Agregar otra hora
          </Button>
        )}
      </Grupo>

      {repite && (
        <>
          <Grupo titulo="Si se hace tarde, la siguiente fecha">
            <Opcion
              type="radio"
              name="repeat_from"
              value="scheduled"
              checked={v.repeat_from === "scheduled"}
              onChange={() => cambiar({ repeat_from: "scheduled" })}
            >
              No cambia. Sirve para medicinas diarias.
            </Opcion>
            <Opcion
              type="radio"
              name="repeat_from"
              value="completed"
              checked={v.repeat_from === "completed"}
              onChange={() => cambiar({ repeat_from: "completed" })}
            >
              Se cuenta desde el día en que se hizo. Sirve para antipulgas y baños.
            </Opcion>
          </Grupo>
          <Field
            label="Última fecha"
            name="ends_on"
            type="date"
            min={v.starts_on || "2000-01-01"}
            max="2100-12-31"
            value={v.ends_on}
            onChange={(e) => cambiar({ ends_on: e.target.value })}
            hint="Opcional. Déjala vacía si no termina."
            error={errores.ends_on}
          />
        </>
      )}

      <SelectField
        label="Quién se encarga"
        name="assigned_to"
        value={v.assigned_to}
        onChange={(e) => cambiar({ assigned_to: e.target.value })}
        hint="Sin responsable, el aviso les llega a todos los dueños y cuidadores."
        error={errores.assigned_to}
      >
        <option value="">Cualquiera</option>
        {cuidadores.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </SelectField>

      <Grupo titulo="Avisar" ayuda="Elige uno o varios." error={errores.remind_days_before}>
        {avisos.map((dias) => {
          const elegido = v.remind_days_before.includes(dias);
          return (
            <Opcion
              key={dias}
              type="checkbox"
              name="remind_days_before"
              value={dias}
              checked={elegido}
              disabled={!elegido && v.remind_days_before.length >= MAXIMO_AVISOS}
              onChange={() =>
                cambiar({
                  remind_days_before: elegido
                    ? v.remind_days_before.filter((d) => d !== dias)
                    : [...v.remind_days_before, dias],
                })
              }
            >
              {describirAvisos([dias])}
            </Opcion>
          );
        })}
      </Grupo>

      <TextareaField
        label="Nota"
        name="note"
        value={v.note}
        onChange={(e) => cambiar({ note: e.target.value })}
        maxLength={1000}
        hint="Opcional. Dosis, marca o cómo le gusta."
        error={errores.note}
      />

      <FormMessage>{estado.error}</FormMessage>
      <BarraAccion>
        <Button type="submit" disabled={guardando} className="flex-1 lg:flex-none">
          {guardando ? "Guardando…" : planId ? "Guardar cambios" : "Crear cuidado"}
        </Button>
        <ButtonLink variant="secondary" href={cancelar}>
          Cancelar
        </ButtonLink>
      </BarraAccion>
    </form>
  );
}

"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { cx } from "@/components/cx";
import { Field } from "@/components/Field";
import { buscarRazas, conMayuscula, ordenarRaza, tieneRazas } from "./razas";

/** Sugiere razas de perro o de gato al escribir. Se puede dejar una que no esté en la lista. */
export function CampoRaza({
  inicial,
  especie,
  error,
}: {
  inicial: string;
  especie: string;
  error?: string;
}) {
  const id = useId();
  const [texto, setTexto] = useState(inicial);
  const [abierta, setAbierta] = useState(false);
  const [activa, setActiva] = useState(-1);
  const sugiere = tieneRazas(especie);
  const opciones = tieneRazas(especie) ? buscarRazas(texto, especie) : [];
  const visible = abierta && opciones.length > 0;

  function cerrar() {
    setAbierta(false);
    setActiva(-1);
  }

  function elegir(raza: string) {
    setTexto(raza);
    cerrar();
  }

  function alTeclear(evento: KeyboardEvent) {
    if (evento.nativeEvent.isComposing || !sugiere) return;
    if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      if (!opciones.length) return;
      evento.preventDefault();
      const paso = evento.key === "ArrowDown" ? 1 : -1;
      setAbierta(true);
      setActiva(
        visible && activa >= 0
          ? (activa + paso + opciones.length) % opciones.length
          : paso === 1
            ? 0
            : opciones.length - 1,
      );
    } else if (visible && evento.key === "Enter") {
      // Con la lista abierta, Enter elige o la cierra; no envía el formulario.
      evento.preventDefault();
      if (activa >= 0) elegir(opciones[activa]);
      else cerrar();
    } else if (visible && evento.key === "Escape") {
      evento.preventDefault();
      cerrar();
    }
  }

  return (
    <div className="relative">
      <Field
        label="Raza (opcional)"
        name="breed"
        maxLength={80}
        autoComplete="off"
        autoCapitalize="sentences"
        value={texto}
        error={error}
        hint={sugiere ? "Escribe las primeras letras y elige. Si no tiene raza, pon Mestizo." : undefined}
        onChange={(e) => {
          const { value, selectionStart } = e.target;
          // Al corregir en medio del texto, la mayúscula espera: cambiarla movería el cursor.
          setTexto(selectionStart === value.length ? conMayuscula(value) : value);
          setAbierta(true);
          setActiva(-1);
        }}
        onFocus={() => setAbierta(texto === "")}
        onBlur={() => {
          setTexto(ordenarRaza(texto));
          cerrar();
        }}
        onKeyDown={alTeclear}
        {...(sugiere && {
          role: "combobox",
          "aria-autocomplete": "list" as const,
          "aria-expanded": visible,
          "aria-controls": visible ? id : undefined,
          "aria-activedescendant": visible && activa >= 0 ? `${id}-${activa}` : undefined,
        })}
      />
      {visible && (
        <ul
          id={id}
          role="listbox"
          aria-label="Razas"
          className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-input border border-field bg-surface"
        >
          {opciones.map((raza, i) => (
            <li
              key={raza}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === activa}
              // El campo conserva el foco: si lo perdiera, la lista se cerraría antes del toque.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => elegir(raza)}
              className={cx("flex min-h-11 cursor-pointer items-center px-3 hover:bg-ground", i === activa && "bg-ground font-semibold")}
            >
              {raza}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

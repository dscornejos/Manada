"use client";

import { useState } from "react";
import { List, ListRow } from "@/components/Card";
import { TarjetaMascota } from "@/components/Collar";
import { cx } from "@/components/cx";
import { Icono } from "@/components/Icono";
import { horaDe, paseo } from "./ejemplo";

function Circulo({ hecho }: { hecho: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "flex size-8 items-center justify-center rounded-full border-2 transition-colors duration-200",
        hecho ? "border-ink bg-ink text-on-primary" : "border-field bg-surface",
      )}
    >
      {hecho && <Icono nombre="listo" grosor={3} className="size-5" />}
    </span>
  );
}

function YaHecho() {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center">
      <Circulo hecho />
      <span className="sr-only">Hecho</span>
    </span>
  );
}

/** Hoy, de mentira: se puede marcar un cuidado sin cuenta. No guarda ni envía nada. */
export function Prueba() {
  const [hora, setHora] = useState<string | null>(null);
  const hecho = hora !== null;

  return (
    <div>
      <p aria-live="polite" className="mb-5 text-center text-muted">
        {hecho
          ? "Listo. Tu familia vería que ya lo hiciste tú."
          : "Pruébalo: toca el círculo del paseo."}
      </p>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <TarjetaMascota nombre="Toby" color="azul" as="h3">
          <List className="mt-2 rounded-none! border-t border-line">
            <ListRow leading={<YaHecho />} title="Desayuno" detail="Lo hizo Rosa a las 7:05 a. m." />
            <ListRow
              leading={
                <button
                  type="button"
                  aria-label={hecho ? "Hecho. Deshacer: Paseo de Toby" : "Marcar como hecho: Paseo de Toby"}
                  onClick={() => setHora(hecho ? null : horaDe(new Date()))}
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90"
                >
                  <Circulo hecho={hecho} />
                </button>
              }
              title="Paseo"
              detail={paseo(hora)}
            />
          </List>
        </TarjetaMascota>
        <TarjetaMascota nombre="Misha" color="mostaza" as="h3">
          <List className="mt-2 rounded-none! border-t border-line">
            <ListRow leading={<YaHecho />} title="Pastilla" detail="Lo hizo Lucía a las 8:30 a. m." />
            <ListRow leading={<YaHecho />} title="Limpiar el arenero" detail="Lo hizo Mateo a las 9:10 a. m." />
          </List>
        </TarjetaMascota>
      </div>
    </div>
  );
}

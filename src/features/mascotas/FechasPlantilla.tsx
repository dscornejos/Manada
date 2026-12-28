"use client";

import { useState } from "react";
import { Field } from "@/components/Field";
import { preguntaUltimaVez, proximaVez } from "@/features/cuidados/proxima";
import { formatFecha } from "@/lib/fechas";
import type { Plantilla } from "./modelo";

/** Pregunta la última vez y con eso propone la próxima, que se puede cambiar. */
export function FechasPlantilla({
  plantilla,
  hoy,
  errores,
}: {
  plantilla: Plantilla;
  hoy: string;
  errores: Record<string, string>;
}) {
  const [ultima, setUltima] = useState("");
  const [proxima, setProxima] = useState(hoy);
  const nombre = plantilla.title.toLocaleLowerCase("es-PE");
  const tocaba = proximaVez(ultima, plantilla, hoy)?.tocaba;

  return (
    <div className="flex flex-col gap-4">
      {preguntaUltimaVez(plantilla) && (
        <Field
          label={`¿Cuándo fue la última vez? (${nombre})`}
          name={`ultima-${plantilla.id}`}
          type="date"
          max={hoy}
          value={ultima}
          onChange={(e) => {
            setUltima(e.target.value);
            const calculada = proximaVez(e.target.value, plantilla, hoy);
            if (calculada) setProxima(calculada.fecha);
          }}
          hint="Con esa fecha calculamos la próxima. Si no la sabes, déjala vacía."
          error={errores[`ultima-${plantilla.id}`]}
        />
      )}
      <Field
        label={`Próxima fecha de ${nombre}`}
        name={`fecha-${plantilla.id}`}
        type="date"
        min={hoy}
        max="2100-12-31"
        value={proxima}
        onChange={(e) => setProxima(e.target.value)}
        hint={
          tocaba && `Tocaba el ${formatFecha(tocaba)}. Te proponemos hoy; cámbiala si ya tienes cita.`
        }
        error={errores[`fecha-${plantilla.id}`]}
      />
    </div>
  );
}

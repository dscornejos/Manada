"use client";

import { useState } from "react";
import { BarraAccion } from "@/components/BarraAccion";
import { Button, ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { estadoRevision, textoRepeticion } from "@/features/cuidados/plantillas";
import { agregarPlantillas } from "./actions";
import { FechasPlantilla } from "./FechasPlantilla";
import type { Plantilla } from "./modelo";
import { useFormulario } from "./useFormulario";

export function FormularioPlantillas({
  petId,
  plantillas,
  hoy,
  alta = false,
}: {
  petId: string;
  plantillas: (Plantilla & { puesta: boolean })[];
  hoy: string;
  /** Viene de agregar la mascota: al terminar sigue a Hoy. */
  alta?: boolean;
}) {
  const { estado, enviando, props, listo } = useFormulario((datos) =>
    agregarPlantillas(petId, datos),
  );
  const [elegidas, setElegidas] = useState<string[]>([]);
  const ocupado = enviando || estado.ok === true;

  return (
    <form {...props} className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {plantillas.map((p) => {
          const revision = estadoRevision(p.kind, p.reviewed_by_vet);
          const marcada = elegidas.includes(p.id);
          return (
            <li key={p.id}>
              <Card className="flex flex-col gap-2">
                {p.puesta ? (
                  <p className="font-semibold">{p.title} · ya está en su calendario</p>
                ) : (
                  <label className="flex min-h-11 items-center gap-3 font-semibold">
                    <input
                      type="checkbox"
                      name="plantilla"
                      value={p.id}
                      checked={marcada}
                      onChange={(e) =>
                        setElegidas((antes) =>
                          e.target.checked ? [...antes, p.id] : antes.filter((id) => id !== p.id),
                        )
                      }
                      className="size-5 shrink-0 accent-primary"
                    />
                    {p.title}
                  </label>
                )}
                <p className="text-sm text-muted">
                  {textoRepeticion(p.repeat_every, p.repeat_unit)}
                  {p.note && `. ${p.note}`}
                </p>
                {/* Lo no revisado ya lo dice, una sola vez, el aviso de arriba. */}
                {p.reviewed_by_vet && revision && <p className="text-sm font-semibold">{revision}</p>}
                {marcada && (
                  <FechasPlantilla plantilla={p} hoy={hoy} errores={estado.errores ?? {}} />
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      {alta && <input type="hidden" name="alta" value="1" />}
      <BarraAccion>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {/* Junto al botón: arriba, en una lista larga, no se vería. */}
          <FormMessage>
            {estado.mensaje ?? (estado.errores ? "Revisa las fechas marcadas." : undefined)}
          </FormMessage>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" className="flex-1 lg:flex-none" disabled={!listo || ocupado}>
              {ocupado ? "Agregando…" : "Agregar al calendario"}
            </Button>
            <ButtonLink href={alta ? "/hoy" : `/mascotas/${petId}`} variant="quiet">
              Omitir por ahora
            </ButtonLink>
          </div>
        </div>
      </BarraAccion>
    </form>
  );
}

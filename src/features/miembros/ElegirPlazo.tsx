import { Field, TextareaField } from "@/components/Field";
import { MAX_INDICACIONES, type Plazo } from "./roles";

export type ValoresPlazo = Plazo & { porDias: boolean; indicaciones: string };

/** Vacío para alguien sin fecha de fin; empieza hoy, y el último día lo elige la persona. */
export const plazoInicial = (hoy: string, plazo?: Plazo | null, indicaciones = ""): ValoresPlazo => ({
  porDias: Boolean(plazo),
  desde: plazo?.desde ?? hoy,
  hasta: plazo?.hasta ?? "",
  indicaciones,
});

export const comoAcceso = ({ porDias, desde, hasta, indicaciones }: ValoresPlazo) => ({
  plazo: porDias ? { desde, hasta } : null,
  indicaciones,
});

export function ElegirPlazo({
  valor,
  onChange,
  hoy,
}: {
  valor: ValoresPlazo;
  onChange: (valor: ValoresPlazo) => void;
  hoy: string;
}) {
  const cambiar = (parte: Partial<ValoresPlazo>) => onChange({ ...valor, ...parte });
  return (
    <>
      <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-button border border-field p-3 has-checked:border-ink has-checked:bg-ground">
        <input
          type="checkbox"
          checked={valor.porDias}
          onChange={(evento) => cambiar({ porDias: evento.target.checked })}
          aria-labelledby="por-dias"
          aria-describedby="por-dias-ayuda"
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span>
          <span id="por-dias" className="block font-semibold">
            Solo por unos días
          </span>
          <span id="por-dias-ayuda" className="block text-sm text-muted">
            Para un viaje, por ejemplo. Al terminar, el acceso se quita solo. El link del
            carné, si lo creaste, sigue abriendo hasta que lo desactives.
          </span>
        </span>
      </label>
      {valor.porDias && (
        <>
          <div className="grid gap-4 min-[24rem]:grid-cols-2">
            <Field
              label="Primer día"
              type="date"
              required
              value={valor.desde}
              onChange={(evento) => cambiar({ desde: evento.target.value })}
            />
            <Field
              label="Último día"
              type="date"
              required
              min={valor.desde > hoy ? valor.desde : hoy}
              value={valor.hasta}
              onChange={(evento) => cambiar({ hasta: evento.target.value })}
            />
          </div>
          <TextareaField
            label="Indicaciones de la casa (opcional)"
            hint="Dónde está la comida, a qué hora pasea, qué evitar. Las ven solo los dueños y esta persona, durante esos días."
            maxLength={MAX_INDICACIONES}
            value={valor.indicaciones}
            onChange={(evento) => cambiar({ indicaciones: evento.target.value })}
          />
        </>
      )}
    </>
  );
}

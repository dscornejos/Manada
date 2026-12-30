import { Card } from "@/components/Card";
import { formatSoles } from "@/lib/moneda";
import { enumerar, quienesDividen, sacarCuentas } from "./cuentas";
import type { Mascota } from "./datos";
import { ElegirEntre } from "./ElegirEntre";

/** Cuánto puso cada persona en una mascota ese mes y quién le debe a quién. */
export function Cuentas({
  mascota,
  gastos,
  elegidos,
  periodo,
  yo,
}: {
  mascota: Mascota;
  gastos: { amount: number; paid_by: string | null }[];
  elegidos: string[];
  /** "diciembre de 2026" */
  periodo: string;
  yo: string;
}) {
  const { miembros } = mascota;
  const nombres = new Map(miembros.map((m) => [m.id, m.nombre]));
  const entre = quienesDividen(miembros, elegidos);
  const { aportes, deudas, dividido, fuera } = sacarCuentas(
    gastos,
    miembros.map((m) => m.id),
    entre,
  );

  const frase = (de: string, a: string) => {
    if (de === yo) return `Le debes a ${nombres.get(a)}`;
    if (a === yo) return `${nombres.get(de)} te debe`;
    return `${nombres.get(de)} le debe a ${nombres.get(a)}`;
  };

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h3>Cuentas de {mascota.nombre}</h3>
        <p className="text-sm break-words text-muted">
          {entre.length > 1
            ? `Lo de ${periodo}, en partes iguales entre ${enumerar(entre.map((id) => nombres.get(id)!))}.`
            : `Lo de ${periodo} le toca todo a ${nombres.get(entre[0])}.`}
        </p>
      </div>

      {deudas.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {deudas.map(({ de, a, monto }) => (
            <li
              key={`${de}-${a}`}
              className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-input bg-ground px-3 py-2"
            >
              <span className="min-w-0 flex-[1_1_min(8rem,50%)] font-semibold break-words">
                {frase(de, a)}
              </span>
              <span className="ml-auto font-heading text-xl font-bold tabular-nums">
                {formatSoles(monto)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-input bg-ground px-3 py-2 font-semibold">Nadie le debe a nadie.</p>
      )}

      {dividido > 0 && (
        <dl className="divide-y divide-line">
          {aportes.map((p) => (
            <div key={p.id} className="flex flex-wrap justify-between gap-x-4 py-2">
              <dt className="min-w-0 flex-[1_1_min(6rem,50%)] break-words">{nombres.get(p.id)}</dt>
              <dd className="ml-auto text-right tabular-nums">
                <span className="block font-semibold">Puso {formatSoles(p.puso)}</span>
                <span className="block text-sm text-muted">Le toca {formatSoles(p.toca)}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {fuera > 0 && (
        <p className="text-sm text-muted">
          No cuenta {formatSoles(fuera)} que pagó alguien que ya no cuida a {mascota.nombre}.
        </p>
      )}
      <ElegirEntre
        mascota={{ id: mascota.id, nombre: mascota.nombre }}
        miembros={miembros.map(({ id, nombre }) => ({ id, nombre }))}
        entre={entre}
      />
    </Card>
  );
}

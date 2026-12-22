import { Card } from "@/components/Card";
import { formatSoles } from "@/lib/moneda";

export type Parte = { clave: string; nombre: string; monto: number };

function Desglose({ titulo, partes }: { titulo: string; partes: Parte[] }) {
  return (
    <div>
      <h3 className="mb-1">{titulo}</h3>
      <dl className="divide-y divide-line">
        {partes.map((parte) => (
          <div key={parte.clave} className="flex justify-between gap-4 py-2">
            <dt className="min-w-0 break-words">{parte.nombre}</dt>
            <dd className="shrink-0 font-semibold tabular-nums">{formatSoles(parte.monto)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ResumenGastos({
  total,
  porCategoria,
  porPersona,
}: {
  total: number;
  porCategoria: Parte[];
  porPersona: Parte[];
}) {
  return (
    <Card className="flex flex-col gap-4">
      <p>
        <span className="block text-sm text-muted">Total del mes</span>
        <span className="font-heading text-3xl font-bold tabular-nums">{formatSoles(total)}</span>
      </p>
      <Desglose titulo="Por categoría" partes={porCategoria} />
      <Desglose titulo="Quién pagó" partes={porPersona} />
    </Card>
  );
}

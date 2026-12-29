import { Card } from "@/components/Card";
import { formatSoles } from "@/lib/moneda";

export type Parte = { clave: string; nombre: string; monto: number };

function Desglose({ titulo, partes }: { titulo: string; partes: Parte[] }) {
  return (
    <div>
      <h3 className="mb-1">{titulo}</h3>
      <dl className="divide-y divide-line">
        {partes.map((parte) => (
          <div key={parte.clave} className="flex flex-wrap justify-between gap-x-4 py-2">
            <dt className="min-w-0 flex-[1_1_min(6rem,50%)] break-words">{parte.nombre}</dt>
            <dd className="ml-auto font-semibold tabular-nums">{formatSoles(parte.monto)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TotalDelMes({ total }: { total: number }) {
  return (
    <p className="mb-6 py-2 text-center">
      <span className="block text-muted">Total del mes</span>
      <span className="block font-heading text-[min(var(--text-5xl),15vw)] font-bold tabular-nums">{formatSoles(total)}</span>
    </p>
  );
}

export function ResumenGastos({
  porCategoria,
  porPersona,
}: {
  porCategoria: Parte[];
  porPersona: Parte[];
}) {
  return (
    <Card className="flex flex-col gap-5">
      <Desglose titulo="Por categoría" partes={porCategoria} />
      <Desglose titulo="Quién pagó" partes={porPersona} />
    </Card>
  );
}

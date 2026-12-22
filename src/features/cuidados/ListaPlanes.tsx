import Link from "next/link";
import { List, ListRow } from "@/components/Card";
import { CollarHeader } from "@/components/Collar";
import { agrupar } from "./mes";
import type { Contexto, Plan } from "./datos";
import { describirRegla } from "./textos";

function Fila({ plan }: { plan: Plan }) {
  return (
    <ListRow
      title={
        <Link
          href={`/cuidados/${plan.id}`}
          className="inline-block py-1 break-words underline-offset-4 hover:underline"
        >
          {plan.title}
        </Link>
      }
      detail={describirRegla(plan)}
    />
  );
}

export function ListaPlanes({ ctx, planes }: { ctx: Contexto; planes: Plan[] }) {
  const porMascota = agrupar(planes, (p) => p.pet_id);
  return (
    <div className="flex flex-col gap-8">
      {ctx.mascotas.map((mascota) => {
        const suyos = porMascota.get(mascota.id) ?? [];
        const activos = suyos.filter((p) => p.active);
        const terminados = suyos.filter((p) => !p.active);
        return (
          <section key={mascota.id} aria-label={mascota.nombre}>
            <CollarHeader {...mascota} />
            {activos.length > 0 ? (
              <List className="mt-2">
                {activos.map((p) => (
                  <Fila key={p.id} plan={p} />
                ))}
              </List>
            ) : (
              <p className="mt-2 px-4 text-muted">Sin cuidados activos.</p>
            )}
            {terminados.length > 0 && (
              <details className="mt-2">
                <summary className="min-h-11 cursor-pointer px-4 py-2.5">
                  Terminados ({terminados.length})
                </summary>
                <List>
                  {terminados.map((p) => (
                    <Fila key={p.id} plan={p} />
                  ))}
                </List>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

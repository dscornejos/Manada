import { FilaEnlace, List } from "@/components/Card";
import { TarjetaMascota } from "@/components/Collar";
import { agrupar } from "./mes";
import type { Contexto, Plan } from "./datos";
import { describirRegla } from "./textos";

function Fila({ plan }: { plan: Plan }) {
  return <FilaEnlace href={`/cuidados/${plan.id}`} title={plan.title} detail={describirRegla(plan)} />;
}

export function ListaPlanes({ ctx, planes }: { ctx: Contexto; planes: Plan[] }) {
  const porMascota = agrupar(planes, (p) => p.pet_id);
  return (
    <div className="flex flex-col gap-4">
      {planes.some((p) => p.active) && (
        <List>
          <FilaEnlace
            href="/cuidados/calendario"
            title="Al calendario de tu celular"
            detail="Agrégalos y tu celular te avisa a su hora"
          />
        </List>
      )}
      {ctx.mascotas.map((mascota) => {
        const suyos = porMascota.get(mascota.id) ?? [];
        const activos = suyos.filter((p) => p.active);
        const terminados = suyos.filter((p) => !p.active);
        return (
          <section key={mascota.id} aria-label={mascota.nombre}>
            <TarjetaMascota {...mascota}>
              {activos.length > 0 ? (
                <List className="mt-2 rounded-none! border-t border-line">
                  {activos.map((p) => (
                    <Fila key={p.id} plan={p} />
                  ))}
                </List>
              ) : (
                <p className="mt-2 border-t border-line px-4 py-4 text-muted">Sin cuidados activos.</p>
              )}
              {terminados.length > 0 && (
                <details className="border-t border-line">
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
            </TarjetaMascota>
          </section>
        );
      })}
    </div>
  );
}

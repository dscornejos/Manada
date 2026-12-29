import type { Metadata } from "next";
import Link from "next/link";
import { Card, List } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { hoyDeLaPersona, leerAutores, leerMascota, leerPesos } from "@/features/mascotas/datos";
import { FormularioPeso } from "@/features/mascotas/FormularioPeso";
import { cambio, formatKg } from "@/features/mascotas/formato";
import { GraficoPeso } from "@/features/mascotas/GraficoPeso";
import { armarGrafico } from "@/features/mascotas/graficoPeso";
import { puedeAgregar, puedeCorregir } from "@/features/mascotas/modelo";
import { formatFecha } from "@/lib/fechas";

export const metadata: Metadata = { title: "Peso" };

export default async function PaginaPeso({ params }: PageProps<"/mascotas/[id]/peso">) {
  const { id } = await params;
  const { mascota, rol, yo } = await leerMascota(id);
  const [pesos, hoy] = await Promise.all([leerPesos(id), hoyDeLaPersona()]);
  const autor = await leerAutores(pesos.map((p) => p.created_by));
  const grafico = armarGrafico(pesos);

  return (
    <>
      <PageHeader volver={{ href: `/mascotas/${id}`, texto: `Volver a ${mascota.name}` }} title="Peso" />
      <div className="flex flex-col gap-6">
        {grafico && (
          <Card>
            {/* Al agregar o borrar un pesaje, vuelve a mostrar el último. */}
            <GraficoPeso key={pesos.length} {...grafico} />
          </Card>
        )}
        {puedeAgregar(rol) && (
          <Card>
            <FormularioPeso petId={id} hoy={hoy} />
          </Card>
        )}
        {pesos.length === 0 ? (
          <EmptyState title="Sin pesajes todavía">
            Cuando se anote el peso de {mascota.name}, aquí se verá cómo cambia.
          </EmptyState>
        ) : (
          <List aria-label="Historial de peso">
            {pesos.map((p, i) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-[1_1_min(8rem,50%)]">
                  <p className="font-semibold">{formatKg(p.kg)}</p>
                  <p className="text-sm text-muted">
                    {formatFecha(p.weighed_on)}
                    {pesos[i + 1] && ` · ${cambio(p.kg, pesos[i + 1].kg)}`}
                  </p>
                  <p className="text-sm text-muted">Anotado por {autor(p.created_by)}</p>
                </div>
                {puedeCorregir(rol, p.created_by, yo) && (
                  <Link
                    href={`/mascotas/${id}/peso/${p.id}`}
                    className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-end underline underline-offset-4"
                  >
                    Editar<span className="sr-only"> el peso del {formatFecha(p.weighed_on)}</span>
                  </Link>
                )}
              </li>
            ))}
          </List>
        )}
      </div>
    </>
  );
}

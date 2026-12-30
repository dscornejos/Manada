import type { ReactNode } from "react";
import { Card, List, ListRow } from "@/components/Card";
import { CollarPuesto } from "@/components/Collar";
import { ROL } from "@/features/miembros/roles";
import { formatSoles } from "@/lib/moneda";

function Funcion({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <section className="lg:row-span-3 lg:grid lg:grid-rows-subgrid lg:gap-y-0">
      <h2>{titulo}</h2>
      <p className="mt-2 mb-5 text-muted">{texto}</p>
      <div>{children}</div>
    </section>
  );
}

const PERSONAS = [
  { nombre: "Mateo", rol: ROL.owner },
  { nombre: "Rosa", rol: ROL.caregiver },
  { nombre: "Lucía", rol: ROL.viewer },
];

const GASTOS = [
  { nombre: "Comida", monto: 158.5 },
  { nombre: "Veterinario", monto: 90 },
];

/** Lo demás que hace Manada, cada cosa con un pedazo de su pantalla. Solo lo ya publicado. */
export function Funciones() {
  return (
    <div className="grid gap-14 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-0">
      <Funcion
        titulo="Su salud, lista para el veterinario"
        texto="Guarda sus vacunas, su peso y sus síntomas. Comparte su carné con un link o lleva un resumen en PDF."
      >
        <div className="overflow-clip rounded-list bg-surface">
          <CollarPuesto nombre="Misha" color="mostaza" />
          <h3 className="mt-2 text-center">Misha</h3>
          <List className="mt-3 rounded-none! border-t border-line">
            <ListRow title="Vacuna antirrábica" detail="Puesta el 12 de marzo" />
            <ListRow title="Lo que sigue" detail="Desparasitación, el 15 de enero" />
          </List>
        </div>
      </Funcion>

      <Funcion
        titulo="Cuánto se gastó y quién pagó"
        texto="Anota cada gasto y mira el total del mes, por categoría y por persona."
      >
        <Card>
          <p className="text-center">
            <span className="block text-muted">Total del mes</span>
            <span className="block font-heading text-[min(var(--text-4xl),13vw)] font-bold tabular-nums">
              {formatSoles(GASTOS.reduce((suma, gasto) => suma + gasto.monto, 0))}
            </span>
          </p>
          <dl className="mt-3 divide-y divide-line border-t border-line">
            {GASTOS.map((gasto) => (
              <div key={gasto.nombre} className="flex flex-wrap justify-between gap-x-4 py-3">
                <dt>{gasto.nombre}</dt>
                <dd className="ml-auto font-semibold tabular-nums">{formatSoles(gasto.monto)}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t border-line pt-3 text-sm text-muted">
            La comida la pagó Rosa y el veterinario, Mateo.
          </p>
        </Card>
      </Funcion>

      <Funcion
        titulo="Quién cuida y quién mira"
        texto="Invita con un link y decide qué puede hacer cada persona con cada mascota."
      >
        <List>
          {PERSONAS.map((persona) => (
            <ListRow
              key={persona.nombre}
              title={persona.nombre}
              trailing={<span className="text-sm font-semibold">{persona.rol.nombre}</span>}
              detail={persona.rol.puede}
            />
          ))}
        </List>
      </Funcion>
    </div>
  );
}

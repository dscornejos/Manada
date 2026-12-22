import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, buttonClass } from "@/components/Button";
import { List, ListRow } from "@/components/Card";
import { Collar } from "@/components/Collar";
import { cx } from "@/components/cx";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { cargarContexto, cargarGastos, cargarNombres } from "@/features/gastos/datos";
import {
  CATEGORIAS,
  leerMes,
  mesVecino,
  nombreMes,
  puedeAgregar,
  puedeCorregir,
  totales,
} from "@/features/gastos/logica";
import { ResumenGastos } from "@/features/gastos/ResumenGastos";
import { formatFecha } from "@/lib/fechas";
import { formatSoles } from "@/lib/moneda";

export const metadata: Metadata = { title: "Gastos" };

function ruta(mes: string, mascota?: string) {
  return `/gastos?${new URLSearchParams({ mes, ...(mascota && { mascota }) })}`;
}

export default async function PaginaGastos({ searchParams }: PageProps<"/gastos">) {
  const params = await searchParams;
  const contexto = await cargarContexto();
  const { mascotas, yo, hoy } = contexto;

  if (!mascotas.length) {
    return (
      <>
        <PageHeader title="Gastos" />
        <EmptyState
          title="Primero, tu mascota"
          action={<ButtonLink href="/mascotas">Ir a Mascotas</ButtonLink>}
        >
          Los gastos se anotan por mascota. Agrega una o pide que te inviten.
        </EmptyState>
      </>
    );
  }

  const elegida = mascotas.find((m) => m.id === params.mascota);
  const actual = hoy.slice(0, 7);
  const mes = leerMes(params.mes, actual);
  const gastos = await cargarGastos(contexto, mes, elegida?.id);
  const nombreDe = await cargarNombres(
    contexto,
    gastos.map((g) => g.paid_by),
  );
  const suma = totales(gastos);
  const mascotaDe = new Map(mascotas.map((m) => [m.id, m]));
  const anota = (elegida ? [elegida] : mascotas).some((m) => !m.archivada && puedeAgregar(m.rol));
  const nuevo = elegida ? `/gastos/nuevo?mascota=${elegida.id}` : "/gastos/nuevo";

  return (
    <>
      <PageHeader
        title="Gastos"
        action={anota && <ButtonLink href={nuevo}>Anotar gasto</ButtonLink>}
      />

      {mascotas.length > 1 && (
        <nav aria-label="Filtrar por mascota" className="mb-4">
          <ul className="flex flex-wrap gap-2">
            {[undefined, ...mascotas].map((m) => {
              const activa = m?.id === elegida?.id;
              return (
                <li key={m?.id ?? "todas"}>
                  <Link
                    href={ruta(mes, m?.id)}
                    aria-current={activa ? "page" : undefined}
                    className={buttonClass(activa ? "primary" : "secondary", "min-h-11 px-4")}
                  >
                    {m?.nombre ?? "Todas"}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <nav aria-label="Cambiar de mes" className="mb-4 flex items-center justify-between gap-2">
        <Link href={ruta(mesVecino(mes, -1), elegida?.id)} className={buttonClass("quiet", "px-2")}>
          Anterior
        </Link>
        <h2 className="text-center">{nombreMes(mes)}</h2>
        <Link
          href={ruta(mesVecino(mes, 1), elegida?.id)}
          aria-hidden={mes === actual || undefined}
          tabIndex={mes === actual ? -1 : undefined}
          className={cx(buttonClass("quiet", "px-2"), mes === actual && "invisible")}
        >
          Siguiente
        </Link>
      </nav>

      {gastos.length === 0 ? (
        <EmptyState
          title="Sin gastos anotados"
          action={anota && <ButtonLink href={nuevo}>Anotar gasto</ButtonLink>}
        >
          Aquí verás cuánto se gastó en comida, veterinario y lo demás, y quién lo pagó.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          <ResumenGastos
            total={suma.total}
            porCategoria={suma.porCategoria.map(([clave, monto]) => ({
              clave,
              monto,
              nombre: CATEGORIAS[clave],
            }))}
            porPersona={suma.porPersona.map(([clave, monto]) => ({
              clave: clave ?? "exmiembro",
              monto,
              nombre: nombreDe(clave),
            }))}
          />
          <section>
            <h2 className="mb-2">Detalle</h2>
            <List>
              {gastos.map((gasto) => {
                const mascota = mascotaDe.get(gasto.pet_id)!;
                const fecha = formatFecha(gasto.spent_on, { day: "numeric", month: "short" });
                return (
                  <ListRow
                    key={gasto.id}
                    leading={<Collar nombre={mascota.nombre} color={mascota.color} size="sm" />}
                    title={CATEGORIAS[gasto.category]}
                    detail={
                      <span className="break-words">
                        {mascota.nombre} · {fecha} · Pagó {nombreDe(gasto.paid_by)}
                        {gasto.note && <span className="block">{gasto.note}</span>}
                      </span>
                    }
                    trailing={
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="font-semibold tabular-nums">
                          {formatSoles(gasto.amount)}
                        </span>
                        {puedeCorregir(mascota.rol, gasto.created_by, yo) && (
                          <Link
                            href={`/gastos/${gasto.id}`}
                            className="flex min-h-11 min-w-11 items-center justify-end underline underline-offset-4"
                          >
                            Editar
                            <span className="sr-only">
                              {" "}
                              {CATEGORIAS[gasto.category]} de {formatSoles(gasto.amount)}
                            </span>
                          </Link>
                        )}
                      </div>
                    }
                  />
                );
              })}
            </List>
          </section>
        </div>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { AlTocar } from "@/components/AlTocar";
import { ButtonLink, buttonClass } from "@/components/Button";
import { Card, List, ListRow } from "@/components/Card";
import { Collar } from "@/components/Collar";
import { cx } from "@/components/cx";
import { EmptyState } from "@/components/EmptyState";
import { Icono } from "@/components/Icono";
import { PageHeader } from "@/components/PageHeader";
import { Cuentas } from "@/features/gastos/Cuentas";
import { leerElegidos } from "@/features/gastos/cuentasGuardadas";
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
import { FormularioGasto } from "@/features/gastos/FormularioGasto";
import { ResumenGastos, TotalDelMes } from "@/features/gastos/ResumenGastos";
import { formatFecha } from "@/lib/fechas";
import { formatSoles } from "@/lib/moneda";

export const metadata: Metadata = { title: "Gastos" };

const FLECHA =
  "flex size-12 items-center justify-center rounded-full active:bg-ink/10 lg:hover:bg-ink/5";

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
          action={<ButtonLink href="/mascotas/nueva">Agregar mascota</ButtonLink>}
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
  // Una por mascota: no todas las cuidan las mismas personas.
  const conCuentas = mascotas
    .map((m) => ({ mascota: m, suyos: gastos.filter((g) => g.pet_id === m.id) }))
    .filter(({ mascota, suyos }) => mascota.miembros.length > 1 && suyos.length > 0);
  const elegidosDe = await leerElegidos();
  const opciones = mascotas.filter((m) => !m.archivada && puedeAgregar(m.rol));
  // Con varias mascotas se pregunta: una ya marcada invita a anotar el gasto en la equivocada.
  const inicial = opciones.find((m) => m.id === elegida?.id) ?? (opciones.length === 1 ? opciones[0] : undefined);

  return (
    <>
      <PageHeader
        title="Gastos"
        action={
          opciones.length > 0 && (
            <Link href="#gastado" className="flex min-h-12 flex-col items-end justify-center">
              <span className="text-sm text-muted">{nombreMes(mes)}</span>
              <span className="font-heading text-xl leading-tight font-bold tabular-nums">
                {formatSoles(suma.total)}
              </span>
              <span className="sr-only">Ver lo que se gastó</span>
            </Link>
          )
        }
      />

      {opciones.length > 0 && (
        <section id="anotar" aria-labelledby="anotar-titulo" className="mb-8">
          <Card>
            <h2 id="anotar-titulo" className="mb-3">
              Anotar gasto
            </h2>
            <FormularioGasto
              mascotas={opciones.map((m) => ({ id: m.id, nombre: m.nombre, pagadores: m.miembros }))}
              inicial={{
                mascota: inicial?.id ?? "",
                monto: "",
                categoria: "",
                fecha: hoy,
                pagador: yo,
                nota: "",
              }}
              yo={yo}
              hoy={hoy}
            />
          </Card>
        </section>
      )}

      <h2 id="gastado" className="mb-3">
        Lo que se gastó
      </h2>
      {mascotas.length > 1 && (
        <nav aria-label="Filtrar por mascota" className="mb-4">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
            {[undefined, ...mascotas].map((m) => {
              const activa = m?.id === elegida?.id;
              return (
                <li key={m?.id ?? "todas"} className="shrink-0">
                  <Link
                    href={ruta(mes, m?.id)}
                    scroll={false}
                    prefetch={false}
                    aria-current={activa ? "page" : undefined}
                    className={cx(
                      buttonClass(activa ? "primary" : "secondary"),
                      "min-h-11! rounded-full!",
                      !activa && "border-line!",
                    )}
                  >
                    <AlTocar>{m?.nombre ?? "Todas"}</AlTocar>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <nav aria-label="Cambiar de mes" className="flex items-center justify-between gap-2">
        <Link
          href={ruta(mesVecino(mes, -1), elegida?.id)}
          scroll={false}
          prefetch={false}
          aria-label="Anterior"
          className={FLECHA}
        >
          <AlTocar><Icono nombre="atras" /></AlTocar>
        </Link>
        <h3 className="text-center">{nombreMes(mes)}</h3>
        <Link
          href={ruta(mesVecino(mes, 1), elegida?.id)}
          scroll={false}
          prefetch={false}
          aria-label="Siguiente"
          aria-hidden={mes === actual || undefined}
          tabIndex={mes === actual ? -1 : undefined}
          className={cx(FLECHA, mes === actual && "invisible")}
        >
          <AlTocar><Icono nombre="adelante" /></AlTocar>
        </Link>
      </nav>

      <TotalDelMes total={suma.total} />

      {gastos.length === 0 ? (
        <EmptyState title="Sin gastos anotados">
          Aquí verás cuánto se gastó en comida, veterinario y lo demás, y quién lo pagó.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          <ResumenGastos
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
          {conCuentas.map(({ mascota, suyos }) => (
            <Cuentas
              key={mascota.id}
              mascota={mascota}
              gastos={suyos}
              elegidos={elegidosDe(mascota.id)}
              periodo={nombreMes(mes).toLowerCase()}
              yo={yo}
            />
          ))}
          <section>
            <h3 className="mb-2">Detalle</h3>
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

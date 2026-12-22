import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { cargarContexto } from "@/features/gastos/datos";
import { FormularioGasto } from "@/features/gastos/FormularioGasto";
import { puedeAgregar } from "@/features/gastos/logica";

export const metadata: Metadata = { title: "Anotar gasto" };

export default async function PaginaNuevoGasto({ searchParams }: PageProps<"/gastos/nuevo">) {
  const { mascota } = await searchParams;
  const { mascotas, yo, hoy } = await cargarContexto();
  const opciones = mascotas.filter((m) => !m.archivada && puedeAgregar(m.rol));
  const elegida = opciones.find((m) => m.id === mascota) ?? opciones[0];

  return (
    <>
      <PageHeader title="Anotar gasto" />
      {elegida ? (
        <FormularioGasto
          mascotas={opciones.map((m) => ({ id: m.id, nombre: m.nombre, pagadores: m.miembros }))}
          inicial={{
            mascota: elegida.id,
            monto: "",
            categoria: "",
            fecha: hoy,
            pagador: yo,
            nota: "",
          }}
          yo={yo}
          hoy={hoy}
        />
      ) : (
        <EmptyState
          title="No puedes anotar gastos"
          action={<ButtonLink href="/gastos">Ver los gastos</ButtonLink>}
        >
          Necesitas ser dueño o cuidador de una mascota. Pide a un dueño que cambie tu rol.
        </EmptyState>
      )}
    </>
  );
}

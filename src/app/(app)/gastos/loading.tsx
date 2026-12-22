import { PageHeader } from "@/components/PageHeader";

export default function CargandoGastos() {
  return (
    <>
      <PageHeader title="Gastos" />
      <p role="status" className="text-muted">
        Cargando gastos…
      </p>
    </>
  );
}

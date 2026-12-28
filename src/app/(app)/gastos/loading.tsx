import { PageHeader } from "@/components/PageHeader";

export default function CargandoGastos() {
  return (
    <>
      <PageHeader title="Gastos" />
      <div role="status">
        <span className="sr-only">Cargando gastos…</span>
        <div aria-hidden="true" className="flex animate-pulse flex-col gap-3">
          <div className="mx-auto my-8 h-12 w-48 rounded-full bg-line" />
          <div className="h-12 rounded-button bg-line" />
          <div className="h-56 rounded-list bg-surface" />
        </div>
      </div>
    </>
  );
}

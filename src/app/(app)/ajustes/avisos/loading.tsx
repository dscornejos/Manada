import { PageHeader } from "@/components/PageHeader";

export default function Cargando() {
  return (
    <>
      <PageHeader volver={{ href: "/ajustes", texto: "Volver a Ajustes" }} title="Avisos e instalación" />
      <div role="status">
        <span className="sr-only">Cargando tus avisos…</span>
        <div aria-hidden="true" className="h-48 animate-pulse rounded-list bg-surface" />
      </div>
    </>
  );
}

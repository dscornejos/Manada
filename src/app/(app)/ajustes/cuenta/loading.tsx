import { PageHeader } from "@/components/PageHeader";

export default function Cargando() {
  return (
    <>
      <PageHeader volver={{ href: "/ajustes", texto: "Volver a Ajustes" }} title="Borrar tu cuenta" />
      <div role="status">
        <span className="sr-only">Revisando tus mascotas…</span>
        <div aria-hidden="true" className="h-48 animate-pulse rounded-list bg-surface" />
      </div>
    </>
  );
}

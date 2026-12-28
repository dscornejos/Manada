/** Estado de carga: la forma de una lista, sin contenido. */
export function Cargando({ titulo }: { titulo: string }) {
  return (
    <div role="status">
      <p className="mb-4 flex min-h-12 items-center font-heading text-3xl font-bold">{titulo}</p>
      <span className="sr-only">Cargando…</span>
      <div aria-hidden="true" className="flex animate-pulse flex-col gap-3">
        <div className="h-20 rounded-list bg-surface" />
        <div className="h-64 rounded-list bg-surface" />
        <div className="h-40 rounded-list bg-surface" />
      </div>
    </div>
  );
}

/** Estado de carga: la forma de una lista, sin contenido. */
export function Cargando({ titulo }: { titulo: string }) {
  return (
    <div role="status">
      <p className="mb-6 flex min-h-11 items-center font-heading text-3xl font-bold">{titulo}</p>
      <span className="sr-only">Cargando…</span>
      <div aria-hidden="true" className="flex animate-pulse flex-col gap-3">
        <div className="h-4 rounded-full bg-line" />
        <div className="h-16 rounded-list bg-surface" />
        <div className="h-16 rounded-list bg-surface" />
        <div className="h-16 rounded-list bg-surface" />
      </div>
    </div>
  );
}

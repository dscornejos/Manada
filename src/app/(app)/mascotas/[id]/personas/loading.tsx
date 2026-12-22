export default function Cargando() {
  return (
    <div role="status" className="flex flex-col gap-4 pt-11">
      <h1>Personas</h1>
      <p className="text-muted">Cargando…</p>
      <div aria-hidden="true" className="h-48 animate-pulse rounded-list bg-surface" />
    </div>
  );
}

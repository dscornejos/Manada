export default function Cargando() {
  return (
    <div role="status" className="flex animate-pulse flex-col gap-4">
      <span className="sr-only">Cargando…</span>
      <div className="h-9 w-40 rounded-input bg-line" />
      <div className="h-20 rounded-list bg-surface" />
      <div className="h-20 rounded-list bg-surface" />
    </div>
  );
}

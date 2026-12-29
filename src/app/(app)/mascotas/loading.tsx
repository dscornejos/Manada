export default function Cargando() {
  return (
    <div role="status" className="flex animate-pulse flex-col gap-4">
      <span className="sr-only">Cargando…</span>
      <div className="h-9 w-40 rounded-input bg-line" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-3 sm:grid-cols-3">
        <div className="h-52 rounded-list bg-surface" />
        <div className="h-52 rounded-list bg-surface" />
      </div>
    </div>
  );
}

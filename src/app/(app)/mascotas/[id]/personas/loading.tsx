export default function Cargando() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <h1 className="flex min-h-11 items-center pl-9 text-xl">Personas</h1>
      <p className="sr-only">Cargando…</p>
      <div aria-hidden="true" className="h-48 animate-pulse rounded-list bg-surface" />
    </div>
  );
}

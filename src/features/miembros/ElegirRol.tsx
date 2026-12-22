import { ROL, type Rol } from "./roles";

export function ElegirRol({
  titulo,
  opciones,
  valor,
  onChange,
}: {
  titulo: string;
  opciones: readonly Rol[];
  valor: Rol;
  onChange: (rol: Rol) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold">{titulo}</legend>
      {opciones.map((rol) => (
        <label
          key={rol}
          className="flex min-h-12 cursor-pointer items-start gap-3 rounded-button border border-field p-3 has-checked:border-ink has-checked:bg-ground"
        >
          <input
            type="radio"
            name="rol"
            value={rol}
            checked={valor === rol}
            onChange={() => onChange(rol)}
            aria-labelledby={`rol-${rol}`}
            aria-describedby={`rol-${rol}-ayuda`}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <span>
            <span id={`rol-${rol}`} className="block font-semibold">
              {ROL[rol].nombre}
            </span>
            <span id={`rol-${rol}-ayuda`} className="block text-sm text-muted">
              {ROL[rol].puede}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

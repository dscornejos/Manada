import { useId, type ComponentProps, type ReactNode } from "react";
import { cx } from "./cx";

type Base = { label: string; hint?: ReactNode; error?: string };

const CONTROL =
  "w-full rounded-input border border-field bg-surface px-3 text-base text-ink placeholder:text-muted aria-invalid:border-danger aria-invalid:border-2";

type Atributos = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

function Envoltorio({
  id,
  label,
  hint,
  error,
  children,
}: Base & { id?: string; children: (atributos: Atributos) => ReactNode }) {
  const generado = useId();
  const controlId = id ?? generado;
  const hintId = hint ? `${controlId}-ayuda` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={controlId} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {children({
        id: controlId,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": cx(hintId, errorId) || undefined,
      })}
      {error && (
        <p id={errorId} role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: Base & ComponentProps<"input">) {
  return (
    <Envoltorio id={id} label={label} hint={hint} error={error}>
      {(a) => <input {...props} {...a} className={cx(CONTROL, "min-h-12", className)} />}
    </Envoltorio>
  );
}

export function SelectField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: Base & ComponentProps<"select">) {
  return (
    <Envoltorio id={id} label={label} hint={hint} error={error}>
      {(a) => <select {...props} {...a} className={cx(CONTROL, "min-h-12", className)} />}
    </Envoltorio>
  );
}

export function TextareaField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: Base & ComponentProps<"textarea">) {
  return (
    <Envoltorio id={id} label={label} hint={hint} error={error}>
      {(a) => <textarea rows={4} {...props} {...a} className={cx(CONTROL, "py-2", className)} />}
    </Envoltorio>
  );
}

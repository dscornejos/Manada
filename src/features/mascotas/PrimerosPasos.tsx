import Link from "next/link";
import { Button, ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { cx } from "@/components/cx";
import { ocultarGuia } from "./accionesGuia";
import type { Guia, Paso } from "./primerosPasos";

function Numero({ n, hecho }: { n: number; hecho: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-semibold",
        hecho ? "border-ink bg-ink text-on-primary" : "border-field",
      )}
    >
      {hecho ? (
        <svg viewBox="0 0 16 16" className="size-4">
          <path d="m3 8.5 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      ) : (
        n
      )}
    </span>
  );
}

function Fila({ paso, n, siguiente }: { paso: Paso; n: number; siguiente: boolean }) {
  const { titulo, detalle, hecho, ir } = paso;
  return (
    <li className="flex gap-3">
      <Numero n={n} hecho={hecho} />
      <div className="min-w-0 flex-1 pt-0.5">
        <p className={cx("font-semibold", hecho && "text-muted")}>
          {titulo}
          {hecho && <span className="sr-only">, listo</span>}
        </p>
        {!hecho && <p className="text-sm break-words text-muted">{detalle}</p>}
        {!hecho && ir && siguiente && (
          <ButtonLink href={ir.href} className="mt-3 w-full sm:w-auto">
            {ir.texto}
          </ButtonLink>
        )}
        {!hecho && ir && !siguiente && (
          <Link
            href={ir.href}
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            {ir.texto}
          </Link>
        )}
      </div>
    </li>
  );
}

/** Lleva a quien agrega una mascota de la mano hasta marcar su primer cuidado. */
export function PrimerosPasos({
  mascota,
  guia,
}: {
  mascota: { id: string; name: string };
  guia: Guia;
}) {
  return (
    <section aria-labelledby="primeros-pasos">
      <Card className="flex flex-col gap-4">
        <div>
          <h2 id="primeros-pasos" className="break-words">
            Primeros pasos con {mascota.name}
          </h2>
          <p className="text-sm text-muted">
            {guia.hechos} de {guia.pasos.length} listos
          </p>
        </div>
        <ol className="flex flex-col gap-4">
          {guia.pasos.map((paso, i) => (
            <Fila key={paso.id} paso={paso} n={i + 1} siguiente={paso.id === guia.siguiente} />
          ))}
        </ol>
        <form action={ocultarGuia.bind(null, mascota.id)} className="-mb-2 border-t border-line pt-2">
          <Button type="submit" variant="quiet" className="-mx-2 min-h-11! px-2!">
            Ocultar esta guía
          </Button>
        </form>
      </Card>
    </section>
  );
}

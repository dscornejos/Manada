import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import { Icono } from "./Icono";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("rounded-list bg-surface p-4", className)} {...props} />;
}

export function List({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cx("divide-y divide-line overflow-clip rounded-list bg-surface", className)}
      {...props}
    />
  );
}

/** Un enlace dentro de `title` puede cubrir toda la fila con `after:absolute after:inset-0`. */
export function ListRow({
  leading,
  title,
  detail,
  trailing,
}: {
  leading?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    // Con letra grande, lo del final baja a otra línea y el texto conserva su ancho.
    <li className="relative flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
      {leading}
      <div className="min-w-0 flex-[1_1_min(8rem,50%)]">
        <p className="font-semibold">{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
      {trailing && <div className="ml-auto max-w-full">{trailing}</div>}
    </li>
  );
}

/** Fila que lleva a otra pantalla: se toca entera y termina en una flecha. */
export function FilaEnlace({
  title,
  detail,
  ...props
}: Omit<ComponentProps<typeof Link>, "title"> & { title: ReactNode; detail?: ReactNode }) {
  return (
    <li>
      <Link
        {...props}
        className="flex min-h-16 items-center gap-3 px-4 py-3 -outline-offset-3 active:bg-ground lg:hover:bg-ground/60"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold break-words">{title}</span>
          {detail && <span className="block text-sm text-muted">{detail}</span>}
        </span>
        <Icono nombre="adelante" className="size-5 text-muted" />
      </Link>
    </li>
  );
}

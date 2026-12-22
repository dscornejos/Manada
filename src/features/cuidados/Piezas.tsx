import Link from "next/link";

export function Volver({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="mb-2 inline-flex min-h-11 items-center underline underline-offset-4">
      {children}
    </Link>
  );
}

export function Dato({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3">
      <dt className="text-sm text-muted">{nombre}</dt>
      <dd className="break-words whitespace-pre-line">{children}</dd>
    </div>
  );
}

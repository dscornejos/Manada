import Link from "next/link";

export function Volver({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="mb-3 inline-flex min-h-11 items-center gap-1 underline underline-offset-4"
    >
      <span aria-hidden="true">←</span> {children}
    </Link>
  );
}

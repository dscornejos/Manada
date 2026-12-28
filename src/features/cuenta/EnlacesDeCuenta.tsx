import Link from "next/link";

const ENLACE = "inline-flex min-h-11 items-center underline underline-offset-4";

export function EnlacesDeCuenta() {
  return (
    <section className="mt-8 flex flex-col items-start gap-1">
      <h2>Tus datos</h2>
      <Link href="/privacidad" className={ENLACE}>
        Cómo cuidamos tu privacidad
      </Link>
      <Link href="/ajustes/cuenta" className={ENLACE}>
        Borrar tu cuenta
      </Link>
    </section>
  );
}

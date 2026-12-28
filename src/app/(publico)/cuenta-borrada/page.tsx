import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Cuenta borrada", robots: { index: false } };

export default function PaginaCuentaBorrada() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-10">
      <Logo />
      <h1 className="mt-8 mb-4">Borramos tu cuenta</h1>
      <p className="mb-6">Gracias por haber usado Manada. Si vuelves, empezarás con una cuenta nueva.</p>
      <ButtonLink href="/" variant="secondary">
        Ir al inicio
      </ButtonLink>
    </main>
  );
}

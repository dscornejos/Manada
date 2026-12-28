import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Logo } from "@/components/Logo";
import { Carne } from "@/features/mascotas/Carne";
import { leerCarnePublico } from "@/features/mascotas/carneDatos";
import { hoyDeLosCuidados } from "@/features/mascotas/modelo";

export const metadata: Metadata = {
  title: "Carné de vacunas",
  description: "Vacunas y desparasitaciones de una mascota.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PaginaCarnePublico({ params }: PageProps<"/carne/[token]">) {
  const leido = await leerCarnePublico((await params).token);

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-5 py-8">
      <Logo />
      {leido ? (
        <>
          <p className="font-semibold">Carné de vacunas</p>
          <Carne carne={leido.carne} fotoUrl={leido.fotoUrl} hoy={hoyDeLosCuidados()} as="h1" />
          <Card className="flex flex-col items-start gap-3">
            <p>¿Tienes una mascota? Lleva sus vacunas y cuidados con tu familia.</p>
            <ButtonLink href="/" variant="secondary">
              Conocer Manada
            </ButtonLink>
          </Card>
        </>
      ) : (
        <>
          <h1>Este carné no está disponible</h1>
          <EmptyState title="Pide el link otra vez">
            Puede que su familia lo haya desactivado o que el link esté incompleto.
          </EmptyState>
        </>
      )}
    </main>
  );
}

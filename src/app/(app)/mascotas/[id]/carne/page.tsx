import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { Carne } from "@/features/mascotas/Carne";
import { leerCarneDeMascota } from "@/features/mascotas/carneDatos";
import { CodigoQr } from "@/features/mascotas/CodigoQr";
import { ActivarCarne, DesactivarCarne, EnviarCarne } from "@/features/mascotas/CompartirCarne";
import { leerMascota } from "@/features/mascotas/datos";
import { hoyDeLosCuidados, puedeAgregar } from "@/features/mascotas/modelo";

export const metadata: Metadata = { title: "Carné de vacunas" };

const ENLACE = "inline-flex min-h-11 min-w-11 items-center underline underline-offset-4";

export default async function PaginaCarne({ params }: PageProps<"/mascotas/[id]/carne">) {
  const { id } = await params;
  const { mascota, fotoUrl, rol } = await leerMascota(id);
  const { carne, link } = await leerCarneDeMascota(id);
  const esDueno = rol === "owner";

  return (
    <>
      <PageHeader
        volver={{ href: `/mascotas/${id}`, texto: `Volver a ${mascota.name}` }}
        title="Carné de vacunas"
      />
      <div className="flex flex-col gap-8">
        {mascota.archived_at ? (
          <FormMessage tono="info">
            {mascota.name} está en el archivo, así que su carné no se puede abrir.
          </FormMessage>
        ) : link ? (
          <Card className="flex flex-col items-center gap-3">
            <CodigoQr texto={link} titulo={`Código QR del carné de ${mascota.name}`} />
            <p className="text-center text-muted">
              Muéstralo en la veterinaria, el hotel o al paseador. Se abre con la cámara, sin crear
              cuenta.
            </p>
            <EnviarCarne link={link} nombre={mascota.name} />
            <a href={link} target="_blank" rel="noreferrer" className={ENLACE}>
              Abrir el carné<span className="sr-only"> (se abre aparte)</span>
            </a>
          </Card>
        ) : (
          <Card className="flex flex-col gap-3">
            <h2>Compártelo sin que nadie cree una cuenta</h2>
            <p>
              Crea un link y un QR para la veterinaria, el hotel o el paseador. Quien lo tenga verá
              solo lo que aparece abajo, siempre al día. No verá notas, adjuntos, gastos ni quiénes
              cuidan a {mascota.name}.
            </p>
            {esDueno ? (
              <ActivarCarne petId={id} />
            ) : (
              <p className="text-muted">Solo un dueño puede crearlo. Pídele que lo haga.</p>
            )}
          </Card>
        )}

        <section aria-labelledby="vista" className="flex flex-col gap-3">
          <h2 id="vista">Lo que se ve en el carné</h2>
          <Carne carne={carne} fotoUrl={fotoUrl} hoy={hoyDeLosCuidados()} as="h3" />
          {puedeAgregar(rol) && (
            <p className="leading-loose">
              Las vacunas salen de{" "}
              <Link href={`/mascotas/${id}/salud`} className="underline underline-offset-4">
                Salud
              </Link>
              ; las desparasitaciones y las próximas fechas, de{" "}
              <Link href="/cuidados" className="underline underline-offset-4">
                Cuidados
              </Link>
              . Si falta una vacuna que ya le pusieron, agrégala en Salud.
            </p>
          )}
        </section>

        {link && esDueno && (
          <section aria-labelledby="desactivar" className="flex flex-col items-start gap-2">
            <h2 id="desactivar">Dejar de compartir</h2>
            <p className="text-muted">
              El link no vence y sigue abriendo aunque retires a alguien de la familia. Desactívalo
              cuando ya no quieras que lo vean.
            </p>
            <DesactivarCarne petId={id} />
          </section>
        )}
      </div>
    </>
  );
}

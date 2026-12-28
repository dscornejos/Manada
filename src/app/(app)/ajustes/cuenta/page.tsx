import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { BorrarCuenta } from "@/features/cuenta/BorrarCuenta";
import { leerReparto } from "@/features/cuenta/datos";
import { nombres } from "@/features/cuenta/logica";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Borrar tu cuenta" };

const ENLACE = "inline-flex min-h-11 items-center underline underline-offset-4";

export default async function PaginaCuenta() {
  await requireUser();
  const { seBorran, siguen, faltaDueno } = await leerReparto();

  return (
    <>
      <Link href="/ajustes" className={ENLACE}>
        Volver a Ajustes
      </Link>
      <PageHeader title="Borrar tu cuenta" />

      {faltaDueno.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2>Antes, elige quién sigue a cargo</h2>
          <p>
            Eres la única persona dueña de {nombres(faltaDueno)}, y otras personas también
            {faltaDueno.length === 1 ? " la cuidan" : " las cuidan"}. Haz dueño a alguien más, o
            borra la mascota desde su perfil.
          </p>
          <ul>
            {faltaDueno.map((mascota) => (
              <li key={mascota.id}>
                <Link href={`/mascotas/${mascota.id}/personas`} className={ENLACE}>
                  Elegir dueño para {mascota.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-3">
            <h2>Qué pasa si la borras</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              <li>Se borran tu nombre, tu correo y tus avisos.</li>
              {seBorran.length > 0 && (
                <li>
                  Se borra todo lo de {nombres(seBorran)}: salud, peso, cuidados, gastos, fotos y
                  adjuntos. Nadie más {seBorran.length === 1 ? "la cuida" : "las cuida"}.
                </li>
              )}
              {siguen.length > 0 && (
                <li>
                  {nombres(siguen)} {siguen.length === 1 ? "sigue" : "siguen"} con las demás
                  personas. Lo que anotaste se queda, sin tu nombre.
                </li>
              )}
              <li>Las copias de seguridad que la incluyen se borran a los 30 días.</li>
            </ul>
          </Card>
          <div className="mt-6">
            <BorrarCuenta />
          </div>
        </>
      )}
    </>
  );
}

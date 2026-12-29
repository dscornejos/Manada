import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { FormMessage } from "@/components/FormMessage";
import { Icono } from "@/components/Icono";
import { Logo } from "@/components/Logo";
import { AceptarInvitacion } from "@/features/miembros/AceptarInvitacion";
import { leerInvitacion } from "@/features/miembros/invitacion";
import { INVITADO, textoPlazo } from "@/features/miembros/roles";
import { conNext, rutaSegura } from "@/lib/rutas";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Invitación",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PaginaInvitacion({ params }: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  const [usuario, invitacion] = await Promise.all([getUser(), leerInvitacion(token)]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 py-8">
      <Logo />
      {invitacion.estado === "vigente" ? (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <span
              aria-hidden="true"
              className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-heading text-4xl font-bold text-on-primary"
            >
              {invitacion.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- foto privada con URL firmada
                <img src={invitacion.fotoUrl} alt="" className="size-full object-cover" />
              ) : (
                Array.from(invitacion.mascota.trim())[0]?.toLocaleUpperCase("es-PE")
              )}
            </span>
            <h1 className="min-w-0 flex-1 basis-44 break-words">Te invitaron a cuidar a {invitacion.mascota}</h1>
          </div>
          <Card>
            <h2 className="text-lg">{invitacion.rol === "viewer" ? "Podrás ver, sin cambiar nada" : "Podrás"}</h2>
            <ul className="mt-2 flex flex-col gap-2">
              {INVITADO[invitacion.rol === "viewer" ? "viewer" : "caregiver"].podras.map((texto) => (
                <li key={texto} className="flex items-center gap-3">
                  <Icono nombre="listo" className="size-5" />
                  {texto}
                </li>
              ))}
            </ul>
            {invitacion.plazo && (
              <p className="mt-3">
                Tendrás acceso <strong>{textoPlazo(invitacion.plazo)}</strong>. Después se quita solo.
              </p>
            )}
          </Card>
          {usuario ? (
            <div className="flex flex-col gap-3">
              {usuario.email && (
                <p className="break-words text-muted">Te unirás con la cuenta {usuario.email}.</p>
              )}
              <AceptarInvitacion codigo={token} />
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <ButtonLink href={conNext("/entrar", rutaSegura(`/invitacion/${token}`))}>
                Entrar para aceptar
              </ButtonLink>
              <p className="text-sm text-muted">
                Si aún no tienes cuenta, la crearás en este paso.
              </p>
            </div>
          )}
        </>
      ) : invitacion.estado === "no-sirve" ? (
        <>
          <h1>Este link ya no sirve</h1>
          <EmptyState
            title="Pide uno nuevo"
            action={
              usuario ? (
                <ButtonLink href="/mascotas">Ver mis mascotas</ButtonLink>
              ) : (
                <ButtonLink href="/entrar">Entrar a Manada</ButtonLink>
              )
            }
          >
            Cada link se usa una sola vez y vence a los 7 días. Si ya lo aceptaste, encontrarás a la
            mascota en tu cuenta.
          </EmptyState>
        </>
      ) : (
        <>
          <h1>Te invitaron a cuidar en familia</h1>
          <FormMessage>
            Todavía no podemos abrir tu invitación: falta configurar el servicio. Guarda este link
            para volver.
          </FormMessage>
        </>
      )}
    </main>
  );
}

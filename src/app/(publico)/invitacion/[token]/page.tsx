import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Logo } from "@/components/Logo";
import { conNext, rutaSegura } from "@/lib/rutas";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Invitación",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PaginaInvitacion({ params }: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  const usuario = await getUser();
  const next = rutaSegura(`/invitacion/${encodeURIComponent(token)}`);

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 py-8">
      <Logo />
      <h1>Te invitaron a cuidar en familia</h1>
      <EmptyState
        title="Todavía no se puede aceptar"
        action={
          usuario ? (
            <ButtonLink href="/hoy">Ir a Hoy</ButtonLink>
          ) : (
            <ButtonLink href={conNext("/entrar", next)}>Entrar a Manada</ButtonLink>
          )
        }
      >
        Las invitaciones estarán listas pronto. Guarda este enlace para volver.
      </EmptyState>
    </main>
  );
}

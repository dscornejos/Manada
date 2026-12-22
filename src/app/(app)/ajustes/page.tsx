import type { Metadata } from "next";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { FormularioNombre } from "@/features/miembros/FormularioNombre";
import { leerPerfil } from "@/features/miembros/perfil";
import { requireUser } from "@/lib/supabase/server";
import { cerrarSesion } from "./actions";

export const metadata: Metadata = { title: "Ajustes" };

export default async function PaginaAjustes() {
  const { usuario } = await requireUser();
  const perfil = await leerPerfil(usuario.id);

  return (
    <>
      <PageHeader title="Ajustes" />
      <Card className="flex flex-col gap-4">
        {perfil ? (
          <FormularioNombre nombre={perfil.display_name} />
        ) : (
          <FormMessage>No pudimos cargar tu perfil. Vuelve a intentarlo en un momento.</FormMessage>
        )}
      </Card>

      <section className="mt-8 flex flex-col items-start gap-3">
        <h2>Tu cuenta</h2>
        {usuario.email && <p className="break-all text-muted">Entraste como {usuario.email}</p>}
        <form action={cerrarSesion}>
          <Button type="submit" variant="secondary">
            Cerrar sesión
          </Button>
        </form>
      </section>
    </>
  );
}

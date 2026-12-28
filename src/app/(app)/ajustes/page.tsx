import type { Metadata } from "next";
import { Card, FilaEnlace, List } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { BotonCerrarSesion } from "@/features/avisos/BotonCerrarSesion";
import { EnlacesDeCuenta } from "@/features/cuenta/EnlacesDeCuenta";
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

      <section className="mt-6">
        <h2 className="mb-2 px-4 text-base">Tu celular</h2>
        <List>
          <FilaEnlace
            href="/ajustes/avisos"
            title="Avisos e instalación"
            detail="Instala Manada, activa los avisos y elige a qué hora llegan."
          />
        </List>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 px-4 text-base">Tu cuenta</h2>
        <Card className="flex flex-col items-start gap-3">
          {usuario.email && <p className="break-all text-muted">Entraste como {usuario.email}</p>}
          <BotonCerrarSesion cerrarSesion={cerrarSesion} />
        </Card>
      </section>
      <EnlacesDeCuenta />
    </>
  );
}

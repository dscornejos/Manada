import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { FormularioNombre } from "@/features/miembros/FormularioNombre";
import { faltaNombre, leerPerfil } from "@/features/miembros/perfil";
import { rutaSegura } from "@/lib/rutas";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bienvenida" };

export default async function PaginaNombre({ searchParams }: PageProps<"/bienvenida">) {
  const { usuario } = await requireUser();
  const next = rutaSegura((await searchParams).next);
  const perfil = await leerPerfil(usuario.id);
  if (perfil && !faltaNombre(perfil)) redirect(next);

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-10">
      <Logo />
      <h1 className="mt-8 mb-6">¿Cómo te llamas?</h1>
      <FormularioNombre next={next} />
    </main>
  );
}

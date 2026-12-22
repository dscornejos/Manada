import { redirect } from "next/navigation";
import { BottomNav } from "@/components/BottomNav";
import { CapturaInstalacion } from "@/features/avisos/CapturaInstalacion";
import { faltaNombre, leerPerfil } from "@/features/miembros/perfil";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { usuario } = await requireUser();
  if (faltaNombre(await leerPerfil(usuario.id))) redirect("/bienvenida");

  return (
    <div className="lg:pl-56">
      <main className="mx-auto w-full max-w-[40rem] px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pt-10">
        {children}
      </main>
      <BottomNav />
      <CapturaInstalacion />
    </div>
  );
}

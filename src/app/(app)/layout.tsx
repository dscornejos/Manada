import { redirect } from "next/navigation";
import { BottomNav } from "@/components/BottomNav";
import { CapturaInstalacion } from "@/features/avisos/CapturaInstalacion";
import { Conexion } from "@/features/avisos/Conexion";
import { faltaNombre, leerPerfil } from "@/features/miembros/perfil";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { usuario, supabase } = await requireUser();
  const [perfil, edita] = await Promise.all([
    leerPerfil(usuario.id),
    supabase
      .from("pet_members")
      .select("pet_id, pets!inner(archived_at)")
      .eq("user_id", usuario.id)
      .neq("role", "viewer")
      .is("pets.archived_at", null)
      .limit(1),
  ]);
  if (faltaNombre(perfil)) redirect("/bienvenida");
  // Sin este dato la app sigue sirviendo: solo falta el atajo para anotar.
  if (edita.error) console.error("No se pudo saber si puede anotar:", edita.error.message);

  return (
    <div className="lg:pl-56">
      <Conexion />
      <main className="mx-auto w-full max-w-[40rem] px-4 pt-(--arriba) pb-4 [--arriba:calc(--spacing(3)+env(safe-area-inset-top))] lg:pb-16 lg:[--arriba:2.5rem]">
        {children}
      </main>
      <BottomNav puedeAnotar={Boolean(edita.data?.length)} />
      <CapturaInstalacion />
    </div>
  );
}

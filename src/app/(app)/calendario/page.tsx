import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";

/** El calendario vive en /hoy. Los enlaces guardados siguen sirviendo. */
export default async function PaginaCalendario({ searchParams }: PageProps<"/calendario">) {
  await requireUser();
  const query = new URLSearchParams();
  for (const [clave, valor] of Object.entries(await searchParams)) {
    if (typeof valor === "string") query.set(clave, valor);
  }
  redirect(query.size ? `/hoy?${query}` : "/hoy");
}

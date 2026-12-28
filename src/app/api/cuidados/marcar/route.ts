import { z } from "zod";
import { marcarEvento } from "@/features/cuidados/acciones";
import { getUser } from "@/lib/supabase/server";

const entrada = z.object({ id: z.uuid() });

const responder = (ok: boolean, mensaje: string, status: number) =>
  Response.json({ ok, mensaje }, { status, headers: { "Cache-Control": "no-store" } });

/** El botón "Ya lo hice" de una notificación. `mensaje` se muestra tal cual en el aviso. */
export async function POST(request: Request) {
  // Otro sitio no puede mandar JSON con la sesión de la persona; un formulario, sí.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return responder(false, "No pudimos marcarlo. Toca aquí para hacerlo en Manada.", 415);
  }
  // requireUser() llevaría a /entrar, y una notificación no puede seguir ese camino.
  if (!(await getUser())) {
    return responder(false, "Tu sesión se cerró. Toca aquí para entrar y marcarlo.", 401);
  }
  const datos = entrada.safeParse(await request.json().catch(() => null));
  if (!datos.success) return responder(false, "Este cuidado ya no existe.", 400);

  const { ok, mensaje } = await marcarEvento({ id: datos.data.id, estado: "done" });
  return responder(ok, mensaje, ok ? 200 : 422);
}

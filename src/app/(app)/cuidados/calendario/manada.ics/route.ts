import { leerParaCalendario } from "@/features/cuidados/calendarioDatos";
import { crearCalendario } from "@/features/cuidados/ics";

/**
 * El archivo con los cuidados elegidos (`?cuidado=`, uno o varios). Pide la sesión y solo entrega
 * lo que esa persona ya puede ver: no es un enlace para suscribirse ni para compartir.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const { ctx, cuidados } = await leerParaCalendario();
  const elegidos = new Set(searchParams.getAll("cuidado"));
  const veces = cuidados.filter((c) => elegidos.has(c.plan.id)).flatMap((c) => c.veces);
  if (!veces.length) {
    return new Response(null, { status: 303, headers: { Location: "/cuidados/calendario" } });
  }
  // Safari en iPhone abre el calendario si el archivo se muestra; los demás lo descargan.
  const modo = searchParams.has("ver") ? "inline" : "attachment";
  return new Response(crearCalendario(veces, { zona: ctx.timezone, app: origin, ahora: new Date() }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `${modo}; filename="manada.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}

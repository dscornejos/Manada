import { leerResumen } from "@/features/mascotas/resumenDatos";
import { crearPdf } from "@/features/mascotas/resumenPdf";

/** Entra solo quien cuida a la mascota: `leerResumen` pide la sesión y revisa que sea miembro. */
export async function GET(_: Request, { params }: RouteContext<"/mascotas/[id]/resumen/pdf">) {
  const { resumen } = await leerResumen((await params).id);
  const pdf = await crearPdf(resumen);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="resumen.pdf"; filename*=UTF-8''${encodeURIComponent(`Resumen de ${resumen.nombre}.pdf`)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

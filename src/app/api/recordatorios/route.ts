import { crearAlmacen } from "@/features/avisos/almacen";
import { autorizado, leerConfiguracion } from "@/features/avisos/configuracion";
import { crearEnvioCorreo } from "@/features/avisos/correo";
import { enviarRecordatorios } from "@/features/avisos/envio";
import { crearEnvioPush } from "@/features/avisos/push";
import { supabaseEnv } from "@/lib/env";

export const maxDuration = 60;

const responder = (cuerpo: object, status: number) =>
  Response.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });

/** La llama cada 15 minutos la tarea `recordatorios` de Supabase. No hay sesión: hay un secreto. */
export async function POST(request: Request) {
  if (!autorizado(request.headers.get("authorization"), process.env.RECORDATORIOS_SECRETO)) {
    return responder({ error: "no autorizado" }, 401);
  }

  const env = supabaseEnv();
  const claveSecreta = process.env.SUPABASE_SECRET_KEY;
  const configuracion = leerConfiguracion(process.env);
  if (!env || !claveSecreta || !configuracion) {
    console.error("Recordatorios sin configurar: ver src/features/avisos/README.md");
    return responder({ error: "falta configuración" }, 503);
  }

  try {
    const { app, vapid, smtp } = configuracion;
    const total = await enviarRecordatorios({
      almacen: crearAlmacen(env.url, claveSecreta),
      push: vapid && crearEnvioPush(vapid),
      correo: smtp && crearEnvioCorreo(smtp),
      app,
    });
    return responder(total, 200);
  } catch (causa) {
    console.error("Falló el envío de recordatorios:", causa);
    return responder({ error: "falló el envío" }, 500);
  }
}

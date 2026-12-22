import { avisoPush, correoDe, type Aviso, type Correo, type MensajePush } from "./mensajes";
import type { Dispositivo, ResultadoPush } from "./push";

export type Cierre =
  | { enviado: true }
  | { enviado: false; error: string; reintentar: boolean };

/** Lo que el envío necesita de la base. La de verdad está en `almacen.ts`. */
export type Almacen = {
  /** Reserva los avisos que tocan. Nadie más los recibe mientras tanto. */
  tomar(canales: { push: boolean; correo: boolean }): Promise<Aviso[]>;
  /** Un aviso al celular que falla sin reintento vuelve en otra tanda como correo. */
  cerrar(id: string, cierre: Cierre): Promise<void>;
  dispositivos(personas: string[]): Promise<Map<string, Dispositivo[]>>;
  quitarDispositivo(id: string): Promise<void>;
  marcarExito(id: string): Promise<void>;
};

type Opciones = {
  almacen: Almacen;
  push: ((dispositivo: Dispositivo, mensaje: MensajePush) => Promise<ResultadoPush>) | null;
  correo: ((correo: Correo) => Promise<void>) | null;
  /** Dirección pública de la app, para los enlaces del correo. */
  app: string;
  /** Pasado este tiempo no toma más tandas; lo que falte sale en la próxima vuelta. */
  limiteMs?: number;
};

const mensajeDe = (causa: unknown) => (causa instanceof Error ? causa.message : String(causa));

export async function enviarRecordatorios({
  almacen,
  push,
  correo,
  app,
  limiteMs = 30_000,
}: Opciones): Promise<{ enviados: number; fallidos: number }> {
  const inicio = Date.now();
  const total = { enviados: 0, fallidos: 0 };

  async function cerrar(aviso: Aviso, cierre: Cierre) {
    total[cierre.enviado ? "enviados" : "fallidos"]++;
    try {
      await almacen.cerrar(aviso.id, cierre);
    } catch (causa) {
      // Queda reservado: se volverá a intentar en unos minutos.
      console.error("No se pudo cerrar un aviso:", mensajeDe(causa));
    }
  }

  async function alCelular(aviso: Aviso, dispositivos: Dispositivo[]) {
    const mensaje = avisoPush(aviso, new Date());
    const resultados = await Promise.all(
      dispositivos.map(async (dispositivo) => {
        const resultado = await push!(dispositivo, mensaje);
        try {
          if (resultado.estado === "ok") await almacen.marcarExito(dispositivo.id);
          if (resultado.estado === "baja") await almacen.quitarDispositivo(dispositivo.id);
        } catch (causa) {
          console.error("No se pudo actualizar un dispositivo:", mensajeDe(causa));
        }
        return resultado;
      }),
    );
    if (resultados.some((r) => r.estado === "ok")) return cerrar(aviso, { enviado: true });
    const motivos = resultados.flatMap((r) => (r.estado === "ok" ? [] : r.motivo));
    return cerrar(aviso, {
      enviado: false,
      error: motivos.join("; ") || "sin dispositivos",
      reintentar: !correo && resultados.some((r) => r.estado === "error"),
    });
  }

  async function porCorreo(avisos: Aviso[]) {
    let cierre: Cierre = { enviado: true };
    try {
      if (!avisos[0].correo) throw new Error("sin correo");
      await correo!(correoDe(avisos, app, new Date()));
    } catch (causa) {
      cierre = { enviado: false, error: mensajeDe(causa), reintentar: true };
    }
    await Promise.all(avisos.map((aviso) => cerrar(aviso, cierre)));
  }

  do {
    const avisos = await almacen.tomar({ push: push !== null, correo: correo !== null });
    if (avisos.length === 0) break;

    const alCel = avisos.filter((aviso) => aviso.canal === "push");
    const correos = Map.groupBy(
      avisos.filter((aviso) => aviso.canal === "email"),
      (aviso) => aviso.persona,
    );
    const dispositivos = alCel.length
      ? await almacen.dispositivos([...new Set(alCel.map((aviso) => aviso.persona))])
      : new Map<string, Dispositivo[]>();

    await Promise.all([
      ...alCel.map((aviso) => alCelular(aviso, dispositivos.get(aviso.persona) ?? [])),
      ...[...correos.values()].map(porCorreo),
    ]);
  } while (Date.now() - inicio < limiteMs);

  return total;
}

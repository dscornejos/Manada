import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Smtp } from "./correo";
import type { Vapid } from "./push";

const texto = z.string().trim().default("");

const esquema = z.object({
  APP_URL: z.url({ protocol: /^https?$/ }).transform((url) => new URL(url).origin),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: texto,
  VAPID_PRIVATE_KEY: texto,
  SMTP_HOST: texto,
  SMTP_PORT: texto.transform((puerto) => Number(puerto) || 587),
  SMTP_USER: texto,
  SMTP_PASS: texto,
  SMTP_FROM: texto,
});

export type Configuracion = { app: string; vapid: Vapid | null; smtp: Smtp | null };

/** null si falta la dirección de la app o si no hay ningún canal para enviar. */
export function leerConfiguracion(
  valores: Record<string, string | undefined>,
): Configuracion | null {
  const { success, data } = esquema.safeParse(valores);
  if (!success) return null;

  const app = data.APP_URL;
  const vapid =
    data.NEXT_PUBLIC_VAPID_PUBLIC_KEY && data.VAPID_PRIVATE_KEY
      ? {
          // Contacto para el servicio de push. Exige https, que en local no hay.
          subject: app.startsWith("https:") ? app : "https://example.com",
          publicKey: data.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
          privateKey: data.VAPID_PRIVATE_KEY,
        }
      : null;
  const smtp =
    data.SMTP_HOST && data.SMTP_FROM
      ? {
          host: data.SMTP_HOST,
          port: data.SMTP_PORT,
          user: data.SMTP_USER,
          pass: data.SMTP_PASS,
          from: data.SMTP_FROM,
        }
      : null;
  return vapid || smtp ? { app, vapid, smtp } : null;
}

const huella = (valor: string) => createHash("sha256").update(valor).digest();

/** Compara `Authorization: Bearer <secreto>` sin revelar por el tiempo cuánto coincide. */
export function autorizado(cabecera: string | null, secreto: string | undefined): boolean {
  if (!secreto || secreto.length < 16) return false;
  return timingSafeEqual(huella(cabecera ?? ""), huella(`Bearer ${secreto}`));
}

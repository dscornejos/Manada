import { createTransport } from "nodemailer";
import type { Correo } from "./mensajes";

export type Smtp = { host: string; port: number; user: string; pass: string; from: string };

const ESPERA_MS = 10_000;

export function crearEnvioCorreo({ host, port, user, pass, from }: Smtp) {
  const transporte = createTransport({
    host,
    port,
    secure: port === 465,
    // Con usuario y contraseña, nunca sin cifrar.
    requireTLS: port !== 465 && user !== "",
    auth: user ? { user, pass } : undefined,
    connectionTimeout: ESPERA_MS,
    greetingTimeout: ESPERA_MS,
    socketTimeout: ESPERA_MS,
  });
  return async (correo: Correo) => {
    await transporte.sendMail({ ...correo, from });
  };
}

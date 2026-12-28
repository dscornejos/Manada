import { z } from "zod";

export type Contacto = { responsable: string | null; correo: string | null };

/** Sin estas variables la página de privacidad igual abre, pero avisa que faltan. */
export function leerContacto(valores: Record<string, string | undefined>): Contacto {
  const correo = z.email().safeParse(valores.PRIVACIDAD_CORREO?.trim());
  return {
    responsable: valores.PRIVACIDAD_RESPONSABLE?.trim() || null,
    correo: correo.success ? correo.data : null,
  };
}

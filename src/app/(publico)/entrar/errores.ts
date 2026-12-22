export const SIN_CONFIGURAR =
  "El ingreso todavía no está disponible: falta configurar el servicio.";

export const ERRORES_DE_REGRESO: Record<string, string> = {
  config: SIN_CONFIGURAR,
  google:
    "No pudimos completar el ingreso. Inténtalo otra vez. Si usaste el enlace del correo, ábrelo en el mismo navegador donde lo pediste.",
  sesion: "Tu sesión no se pudo abrir. Vuelve a entrar.",
};

export type ErrorDeAcceso = { code?: string; status?: number; name?: string };

/** Traduce los errores de Supabase Auth a algo que se entienda. */
export function mensajeDeError(error: ErrorDeAcceso, paso: "correo" | "codigo"): string {
  switch (error.code) {
    case "otp_expired":
      return "El código no es correcto o ya venció. Revísalo o pide uno nuevo.";
    case "over_email_send_rate_limit":
      return "Ya te enviamos varios correos. Espera unos minutos antes de pedir otro.";
    case "over_request_rate_limit":
      return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
    case "email_address_invalid":
    case "validation_failed":
      return paso === "correo"
        ? "Revisa que tu correo esté bien escrito."
        : "Revisa el código: son 6 números.";
    case "email_address_not_authorized":
    case "email_provider_disabled":
    case "otp_disabled":
    case "signup_disabled":
      return "El ingreso por correo no está habilitado para esta dirección.";
  }
  if (error.status === 429) return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
  if (error.name === "AuthRetryableFetchError") {
    return "No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.";
  }
  return paso === "correo"
    ? "No pudimos enviar el código. Inténtalo otra vez."
    : "No pudimos comprobar el código. Inténtalo otra vez.";
}

type ErrorDeBase = { code?: string; message: string };

export const SIN_PERMISO =
  "No tienes permiso para cambiar este cuidado. Pide a un dueño de la mascota que revise tu rol.";

/** Traduce los errores de la base a una frase que dice qué hacer. */
export function mensajeDeError(error: ErrorDeBase) {
  if (error.message.includes("assignee_not_allowed")) {
    return "Esa persona ya no puede marcar cuidados de esta mascota. Elige a otra.";
  }
  if (error.message.includes("not_latest_event")) {
    return "Solo puedes deshacer la última vez que se hizo. Deshaz primero la más reciente.";
  }
  if (error.code === "42501" || error.message.includes("not_allowed")) return SIN_PERMISO;
  return "No pudimos guardar el cambio. Inténtalo otra vez.";
}

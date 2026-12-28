import { unstable_rethrow } from "next/navigation";

/**
 * Llama a una server action sin perder la pantalla si se corta la conexión:
 * devuelve `siFalla` en vez de subir el error a `error.tsx`, que vacía el formulario.
 */
export async function sinPerderPantalla<T>(enviar: () => Promise<T>, siFalla: T): Promise<T> {
  try {
    return await enviar();
  } catch (error) {
    unstable_rethrow(error); // redirect() y notFound() siguen su camino.
    console.error(error);
    return siFalla;
  }
}

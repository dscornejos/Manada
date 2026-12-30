import { cookies } from "next/headers";

/** Entre quiénes divide esta persona los gastos de una mascota, solo en este dispositivo. */
export const cookieCuentas = (mascota: string) => `cuentas-${mascota}`;

export async function leerElegidos() {
  const galletas = await cookies();
  return (mascota: string) => galletas.get(cookieCuentas(mascota))?.value.split(".") ?? [];
}

"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { cookieCuentas } from "./cuentasGuardadas";

const UN_ANIO = 365 * 24 * 60 * 60;
/** Más ids no caben bien en una cookie. */
const esquema = z.object({ mascota: z.guid(), entre: z.array(z.guid()).min(1).max(40) });

/** Recuerda en este dispositivo entre quiénes se divide. No cambia nada para los demás. */
export async function elegirEntre(mascota: string, entre: string[]): Promise<{ error?: string }> {
  await requireUser();
  const entrada = esquema.safeParse({ mascota, entre });
  if (!entrada.success) return { error: "Elige al menos a una persona." };

  (await cookies()).set(cookieCuentas(entrada.data.mascota), entrada.data.entre.join("."), {
    path: "/gastos",
    maxAge: UN_ANIO,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  revalidatePath("/gastos", "layout");
  return {};
}

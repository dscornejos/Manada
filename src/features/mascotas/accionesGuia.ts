"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { COOKIE_GUIA, guiasOcultas } from "./primerosPasosDatos";

const UN_ANIO = 365 * 24 * 60 * 60;
/** Más ids no entran bien en una cookie; se olvidan los más viejos. */
const MAXIMO = 20;

export async function ocultarGuia(petId: string): Promise<void> {
  await requireUser();
  if (!z.guid().safeParse(petId).success) return;
  const ids = [...new Set([...(await guiasOcultas()), petId])].slice(-MAXIMO);
  (await cookies()).set(COOKIE_GUIA, ids.join("."), {
    path: "/",
    maxAge: UN_ANIO,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  revalidatePath("/", "layout");
}

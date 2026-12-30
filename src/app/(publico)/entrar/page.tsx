import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { supabaseEnv } from "@/lib/env";
import { rutaSegura } from "@/lib/rutas";
import { getUser } from "@/lib/supabase/server";
import { ERRORES_DE_REGRESO } from "./errores";
import { FormularioEntrar } from "./FormularioEntrar";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaEntrar({ searchParams }: PageProps<"/entrar">) {
  const params = await searchParams;
  const next = rutaSegura(params.next);
  const motivo = typeof params.error === "string" ? params.error : undefined;

  if (await getUser()) redirect(`/auth/callback?next=${encodeURIComponent(next)}`);

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-10">
      <Link href="/" className="inline-flex min-h-11 items-center">
        <Logo />
      </Link>
      <h1 className="mt-8 mb-6">Entra a Manada</h1>
      <FormularioEntrar
        next={next}
        configurado={supabaseEnv() !== null}
        errorInicial={motivo ? ERRORES_DE_REGRESO[motivo] : undefined}
      />
      <p className="mt-8">
        <strong>¿No puedes entrar?</strong> Manada está en prueba. Pide acceso a quien te la mostró o
        te invitó.
      </p>
      <p className="mt-4 text-sm text-muted">
        Al entrar aceptas cómo usamos tus datos. Lee{" "}
        <Link href="/privacidad" className="underline underline-offset-4">
          tu privacidad en Manada
        </Link>
        .
      </p>
    </main>
  );
}

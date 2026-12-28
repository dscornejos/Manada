"use client";

import { Logo } from "@/components/Logo";
import { NoSePudoCargar } from "@/features/miembros/NoSePudoCargar";

export default function ErrorCarne(props: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 py-8">
      <Logo />
      <NoSePudoCargar titulo="No pudimos abrir el carné" {...props} />
    </main>
  );
}

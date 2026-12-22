"use client";

import { NoSePudoCargar } from "@/features/miembros/NoSePudoCargar";

export default function ErrorPersonas(props: { error: unknown; retry: () => void }) {
  return <NoSePudoCargar titulo="No pudimos cargar las personas" {...props} />;
}

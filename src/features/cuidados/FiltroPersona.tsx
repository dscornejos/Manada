"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cx } from "@/components/cx";

export function FiltroPersona({
  persona,
  personas,
}: {
  persona: string;
  personas: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const actuales = useSearchParams();
  const [cargando, iniciar] = useTransition();

  function cambiar(valor: string) {
    const query = new URLSearchParams(actuales);
    if (valor) query.set("persona", valor);
    else query.delete("persona");
    iniciar(() => router.replace(`/hoy?${query}`, { scroll: false }));
  }

  return (
    <label aria-busy={cargando} className={cx("max-w-full shrink-0 transition-opacity", cargando && "opacity-50")}>
      <span className="sr-only">Persona</span>
      <select
        className="min-h-11 max-w-full min-w-0 rounded-button border border-field bg-surface px-3 text-base text-ink"
        value={persona === "todas" ? "" : persona}
        onChange={(e) => cambiar(e.target.value)}
      >
        <option value="">De todos</option>
        <option value="nadie">Sin responsable</option>
        {personas.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nombre}
          </option>
        ))}
      </select>
    </label>
  );
}

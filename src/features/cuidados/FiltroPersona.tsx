"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { SelectField } from "@/components/Field";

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
    <div aria-busy={cargando}>
      <SelectField
        label="Persona"
        value={persona === "todas" ? "" : persona}
        onChange={(e) => cambiar(e.target.value)}
      >
        <option value="">Todas</option>
        <option value="nadie">Sin responsable</option>
        {personas.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nombre}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { SelectField } from "@/components/Field";

type Opcion = { id: string; nombre: string };

export function FiltrosCalendario({
  mascota,
  persona,
  mascotas,
  personas,
}: {
  mascota: string;
  persona: string;
  mascotas: Opcion[];
  personas: Opcion[];
}) {
  const router = useRouter();
  const actuales = useSearchParams();
  const [cargando, iniciar] = useTransition();

  function cambiar(clave: string, valor: string) {
    const query = new URLSearchParams(actuales);
    if (valor) query.set(clave, valor);
    else query.delete(clave);
    iniciar(() => router.replace(`/calendario?${query}`, { scroll: false }));
  }

  return (
    <div aria-busy={cargando} className="mb-4 grid grid-cols-2 gap-3">
      <SelectField label="Mascota" value={mascota} onChange={(e) => cambiar("mascota", e.target.value)}>
        <option value="">Todas</option>
        {mascotas.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nombre}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Persona"
        value={persona === "todas" ? "" : persona}
        onChange={(e) => cambiar("persona", e.target.value)}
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

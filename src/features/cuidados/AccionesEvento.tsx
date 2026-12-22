"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { SelectField, TextareaField } from "@/components/Field";
import { asignarEvento, marcarEvento, reabrirEvento } from "./acciones";
import { useEjecutar } from "./Avisos";

/** Marcar una vez desde su pantalla, que es la que abre un aviso. */
export function MarcarEvento({
  id,
  responsable,
  cuidadores,
}: {
  id: string;
  responsable: string | null;
  cuidadores: { id: string; nombre: string }[];
}) {
  const ejecutar = useEjecutar();
  const [ocupado, iniciar] = useTransition();
  const [nota, setNota] = useState("");
  const marcar = (estado: "done" | "skipped") =>
    iniciar(async () => {
      await ejecutar(() => marcarEvento({ id, estado, nota }));
    });

  return (
    <div className="flex flex-col gap-6">
      <TextareaField
        label="Nota de esta vez"
        rows={2}
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        maxLength={1000}
        hint="Opcional. Por ejemplo: la escupió y se la di otra vez."
      />
      <div className="flex flex-wrap gap-3">
        <Button disabled={ocupado} onClick={() => marcar("done")} className="flex-1">
          Marcar como hecho
        </Button>
        <Button variant="secondary" disabled={ocupado} onClick={() => marcar("skipped")}>
          Omitir esta vez
        </Button>
      </div>
      <SelectField
        label="Quién se encarga esta vez"
        value={responsable ?? ""}
        disabled={ocupado}
        onChange={(e) => {
          const persona = e.target.value || null;
          iniciar(async () => {
            await ejecutar(() => asignarEvento(id, persona));
          });
        }}
        hint="Solo cambia esta fecha. Para las demás, edita el cuidado."
      >
        <option value="">Cualquiera</option>
        {cuidadores.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

export function DeshacerEvento({ id }: { id: string }) {
  const ejecutar = useEjecutar();
  const [ocupado, iniciar] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={ocupado}
      onClick={() =>
        iniciar(async () => {
          await ejecutar(() => reabrirEvento(id));
        })
      }
    >
      Deshacer
    </Button>
  );
}

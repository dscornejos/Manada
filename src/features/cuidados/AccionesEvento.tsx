"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { SelectField, TextareaField } from "@/components/Field";
import { asignarEvento, marcarEvento, reabrirEvento } from "./acciones";
import { useEjecutar } from "./Avisos";
import { Compartir } from "./Compartir";
import { ConfirmarDeshacer } from "./ConfirmarDeshacer";

/** Marcar una vez desde su pantalla, que es la que abre un aviso. */
export function MarcarEvento({
  id,
  responsable,
  cuidadores,
  mensaje,
}: {
  id: string;
  responsable: string | null;
  cuidadores: { id: string; nombre: string }[];
  /** Lo que se manda al grupo junto con el enlace. */
  mensaje: string;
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
      <div className="flex flex-col gap-3">
        <Button disabled={ocupado} onClick={() => marcar("done")}>
          Ya lo hice
        </Button>
        <Compartir texto={mensaje} ruta={`/cuidados/evento/${id}`}>
          Pedirlo en el grupo
        </Compartir>
      </div>
      <TextareaField
        label="Nota de esta vez"
        rows={2}
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        maxLength={1000}
        hint="Opcional. Escríbela antes de marcar. Por ejemplo: la escupió y se la di otra vez."
      />
      <Button variant="secondary" disabled={ocupado} onClick={() => marcar("skipped")}>
        Omitir esta vez
      </Button>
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

export function DeshacerEvento({ id, deOtro }: { id: string; deOtro: string | null }) {
  const ejecutar = useEjecutar();
  const [ocupado, iniciar] = useTransition();
  // null: aún no se preguntó, y la hoja no se dibuja en cada fila.
  const [preguntando, setPreguntando] = useState<boolean | null>(null);
  const deshacer = () =>
    iniciar(async () => {
      await ejecutar(() => reabrirEvento(id));
    });
  return (
    <>
      <Button
        variant="secondary"
        disabled={ocupado}
        onClick={() => (deOtro ? setPreguntando(true) : deshacer())}
      >
        Deshacer
      </Button>
      {deOtro && preguntando !== null && (
        <ConfirmarDeshacer
          open={preguntando}
          detalle={deOtro}
          onClose={() => setPreguntando(false)}
          onConfirmar={deshacer}
        />
      )}
    </>
  );
}

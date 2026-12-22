"use client";

import { useState, useTransition } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { borrarPlan, cambiarActivo } from "./acciones";
import { useEjecutar } from "./Avisos";

type Pregunta = "terminar" | "borrar";

export function AccionesPlan({
  id,
  titulo,
  activo,
  puedeBorrar,
}: {
  id: string;
  titulo: string;
  activo: boolean;
  puedeBorrar: boolean;
}) {
  const ejecutar = useEjecutar();
  const [ocupado, iniciar] = useTransition();
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  // Mantiene el texto mientras la hoja se cierra.
  const [ultima, setUltima] = useState<Pregunta>("terminar");

  const preguntar = (cual: Pregunta) => {
    setUltima(cual);
    setPregunta(cual);
  };
  const hacer = (accion: Parameters<typeof ejecutar>[0]) => {
    setPregunta(null);
    iniciar(async () => {
      await ejecutar(accion);
    });
  };

  return (
    <div className="flex flex-wrap gap-3">
      <ButtonLink variant="secondary" href={`/cuidados/${id}/editar`}>
        Editar
      </ButtonLink>
      {activo ? (
        <Button variant="secondary" disabled={ocupado} onClick={() => preguntar("terminar")}>
          Terminar
        </Button>
      ) : (
        <Button variant="secondary" disabled={ocupado} onClick={() => hacer(() => cambiarActivo(id, true))}>
          Reanudar
        </Button>
      )}
      {puedeBorrar && (
        <Button variant="quiet" disabled={ocupado} className="text-danger!" onClick={() => preguntar("borrar")}>
          Borrar
        </Button>
      )}

      <Sheet
        open={pregunta !== null}
        onClose={() => setPregunta(null)}
        title={ultima === "terminar" ? "¿Terminar este cuidado?" : "¿Borrar este cuidado?"}
      >
        <p className="mb-5">
          {ultima === "terminar"
            ? `${titulo} dejará de aparecer en Hoy y en el calendario desde hoy. Su historial se conserva y puedes reanudarlo.`
            : `Se borrará ${titulo} con todo su historial de quién lo hizo. No se puede deshacer. Si solo quieres que deje de aparecer, termínalo.`}
        </p>
        <Button
          className={ultima === "borrar" ? "w-full bg-danger! hover:bg-danger/90!" : "w-full"}
          onClick={() =>
            hacer(ultima === "terminar" ? () => cambiarActivo(id, false) : () => borrarPlan(id))
          }
        >
          {ultima === "terminar" ? "Terminar cuidado" : "Borrar con su historial"}
        </Button>
      </Sheet>
    </div>
  );
}

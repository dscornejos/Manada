"use client";

import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";

/** Deshacer borra quién lo hizo y cuándo: si fue otra persona, primero se pregunta. */
export function ConfirmarDeshacer({
  open,
  detalle,
  onClose,
  onConfirmar,
}: {
  open: boolean;
  /** Quién lo marcó: "Lo hizo Mateo a las 8:05 a. m." */
  detalle: string;
  onClose: () => void;
  onConfirmar: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="¿Quitar lo que marcó otra persona?">
      <p className="mb-5">
        {detalle.replace(/\.$/, "")}. Si lo quitas, volverá a aparecer como pendiente para todos.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button className="flex-1" onClick={onClose}>
          Dejarlo como está
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            onClose();
            onConfirmar();
          }}
        >
          Quitar la marca
        </Button>
      </div>
    </Sheet>
  );
}

"use client";

import { Borrar } from "@/features/mascotas/Acciones";
import { borrarSintoma } from "./actions";

export function BorrarSintoma({ petId, sintomaId }: { petId: string; sintomaId: string }) {
  return (
    <Borrar
      texto="Borrar síntoma"
      titulo="¿Borrar este síntoma?"
      detalle="Se borra también su foto. No se puede deshacer."
      accion={() => borrarSintoma(petId, sintomaId)}
    />
  );
}

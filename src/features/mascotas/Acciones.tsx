"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { archivarMascota, borrarMascota, borrarPeso, borrarRegistro } from "./actions";
import type { Estado } from "./modelo";

function useAccion() {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string>();
  const [ocupado, iniciar] = useTransition();

  function ejecutar(accion: () => Promise<Estado>) {
    setMensaje(undefined);
    iniciar(async () => {
      try {
        const resultado = await accion();
        setMensaje(resultado.mensaje);
        if (resultado.ir) router.replace(resultado.ir);
      } catch (error) {
        console.error(error);
        setMensaje("No pudimos hacer el cambio. Inténtalo otra vez.");
      }
    });
  }

  return { mensaje, ocupado, ejecutar };
}

/** Botón de borrar que siempre pide confirmar. */
export function Borrar({
  texto,
  titulo,
  detalle,
  accion,
}: {
  texto: string;
  titulo: string;
  detalle: string;
  accion: () => Promise<Estado>;
}) {
  const [abierto, setAbierto] = useState(false);
  const { mensaje, ocupado, ejecutar } = useAccion();

  return (
    <>
      <Button variant="quiet" className="text-danger" onClick={() => setAbierto(true)}>
        {texto}
      </Button>
      <Sheet open={abierto} onClose={() => setAbierto(false)} title={titulo}>
        <div className="flex flex-col gap-4">
          <p>{detalle}</p>
          <FormMessage>{mensaje}</FormMessage>
          <Button className="bg-danger! hover:bg-danger/90!" disabled={ocupado} onClick={() => ejecutar(accion)}>
            {ocupado ? "Borrando…" : "Sí, borrar"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

export function BorrarMascota({ petId, nombre }: { petId: string; nombre: string }) {
  return (
    <Borrar
      texto={`Borrar a ${nombre}`}
      titulo={`¿Borrar a ${nombre}?`}
      detalle="Se borran su perfil, salud, síntomas, peso, cuidados y gastos, para todas las personas. No se puede deshacer."
      accion={() => borrarMascota(petId)}
    />
  );
}

export function BorrarRegistro({ petId, registroId }: { petId: string; registroId: string }) {
  return (
    <Borrar
      texto="Borrar registro"
      titulo="¿Borrar este registro?"
      detalle="Se borra también su adjunto. No se puede deshacer."
      accion={() => borrarRegistro(petId, registroId)}
    />
  );
}

export function BorrarPeso({ petId, pesoId }: { petId: string; pesoId: string }) {
  return (
    <Borrar
      texto="Borrar peso"
      titulo="¿Borrar este peso?"
      detalle="No se puede deshacer."
      accion={() => borrarPeso(petId, pesoId)}
    />
  );
}

export function ArchivarMascota({ petId, archivada }: { petId: string; archivada: boolean }) {
  const { mensaje, ocupado, ejecutar } = useAccion();
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        disabled={ocupado}
        onClick={() => ejecutar(() => archivarMascota(petId, !archivada))}
      >
        {archivada ? "Sacar del archivo" : "Archivar"}
      </Button>
      <FormMessage>{mensaje}</FormMessage>
    </div>
  );
}

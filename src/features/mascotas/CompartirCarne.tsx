"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { activarCarne, desactivarCarne } from "./accionesCarne";
import type { Estado } from "./modelo";

const SIN_CONEXION = "No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.";

function useCambio() {
  const [error, setError] = useState<string>();
  const [ocupado, iniciar] = useTransition();
  const cambiar = (accion: () => Promise<Estado>, alTerminar?: () => void) => {
    setError(undefined);
    iniciar(async () => {
      try {
        const resultado = await accion();
        if (resultado.ok) alTerminar?.();
        else setError(resultado.mensaje);
      } catch (motivo) {
        // Una sesión vencida redirige a la entrada: Next debe recibirla.
        if (motivo && typeof motivo === "object" && "digest" in motivo) throw motivo;
        setError(SIN_CONEXION);
      }
    });
  };
  return { error, ocupado, cambiar };
}

export function ActivarCarne({ petId }: { petId: string }) {
  const { error, ocupado, cambiar } = useCambio();
  return (
    <div className="flex flex-col gap-3">
      <FormMessage>{error}</FormMessage>
      <Button disabled={ocupado} onClick={() => cambiar(() => activarCarne(petId))}>
        {ocupado ? "Creando…" : "Crear link y QR"}
      </Button>
    </div>
  );
}

export function EnviarCarne({ link, nombre }: { link: string; nombre: string }) {
  const [aviso, setAviso] = useState<{ tono: "ok" | "error"; texto: string }>();

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setAviso({ tono: "ok", texto: "Link copiado. Ya puedes pegarlo en un mensaje." });
    } catch {
      setAviso({
        tono: "error",
        texto: "No pudimos copiarlo. Abre el carné y copia la dirección del navegador.",
      });
    }
  }

  async function compartir() {
    // Algunos navegadores de escritorio no tienen menú para compartir.
    if (!navigator.share) return copiar();
    try {
      await navigator.share({ text: `Carné de vacunas de ${nombre}`, url: link });
    } catch (motivo) {
      // Cerrar el menú sin elegir nada no es un error.
      if ((motivo as Error).name !== "AbortError") await copiar();
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <Button onClick={() => void compartir()}>Compartir link</Button>
      <Button variant="secondary" onClick={() => void copiar()}>
        Copiar link
      </Button>
      <FormMessage tono={aviso?.tono}>{aviso?.texto}</FormMessage>
    </div>
  );
}

export function DesactivarCarne({ petId }: { petId: string }) {
  const [abierto, setAbierto] = useState(false);
  const { error, ocupado, cambiar } = useCambio();
  return (
    <>
      <Button variant="quiet" className="text-danger" onClick={() => setAbierto(true)}>
        Desactivar link
      </Button>
      <Sheet open={abierto} onClose={() => setAbierto(false)} title="¿Desactivar el link?">
        <div className="flex flex-col gap-4">
          <p>
            Quien tenga el link o el QR ya no podrá ver el carné. Si luego creas otro, será
            distinto: tendrás que enviarlo de nuevo.
          </p>
          <FormMessage>{error}</FormMessage>
          <Button
            className="bg-danger! hover:bg-danger/90!"
            disabled={ocupado}
            onClick={() => cambiar(() => desactivarCarne(petId), () => setAbierto(false))}
          >
            {ocupado ? "Desactivando…" : "Sí, desactivar"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

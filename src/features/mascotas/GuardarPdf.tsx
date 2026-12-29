"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";

type Aviso = { tono: "ok" | "error" | "info"; texto: string };

const FALLO: Aviso = {
  tono: "error",
  texto: "No pudimos crear el PDF. Revisa tu internet e inténtalo otra vez.",
};

/**
 * En el celular abre el menú de compartir, que también guarda en Archivos: la app instalada
 * en iPhone no tiene un lugar confiable donde descargar. En computadora, descarga.
 */
export function GuardarPdf({ petId, nombre }: { petId: string; nombre: string }) {
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso>();
  // Se conserva solo si el navegador pide otro toque para compartirlo.
  const pendiente = useRef<File>(undefined);

  async function pedir() {
    const respuesta = await fetch(`/mascotas/${petId}/resumen/pdf`);
    // Una sesión vencida termina en la página de entrada, que no es un PDF.
    if (!respuesta.ok || respuesta.headers.get("content-type") !== "application/pdf") {
      throw new Error(`Respuesta ${respuesta.status}`);
    }
    return new File([await respuesta.blob()], `Resumen de ${nombre.replace(/[\\/:*?"<>|]/g, " ")}.pdf`, {
      type: "application/pdf",
    });
  }

  async function guardar() {
    setAviso(undefined);
    setOcupado(true);
    try {
      const archivo = pendiente.current ?? (await pedir());
      pendiente.current = undefined;
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [archivo] })) {
        try {
          await navigator.share({ files: [archivo] });
        } catch (motivo) {
          const { name } = motivo as Error;
          if (name === "NotAllowedError") {
            pendiente.current = archivo;
            setAviso({ tono: "info", texto: "El PDF está listo. Toca el botón otra vez." });
          } else if (name !== "AbortError") {
            // Cerrar el menú sin elegir nada no es un error.
            descargar(archivo);
          }
        }
      } else {
        descargar(archivo);
        setAviso({ tono: "ok", texto: "PDF descargado." });
      }
    } catch (motivo) {
      console.warn("No se pudo crear el PDF:", motivo);
      setAviso(FALLO);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button disabled={ocupado} onClick={() => void guardar()}>
        {ocupado ? "Creando PDF…" : "Guardar o enviar PDF"}
      </Button>
      <FormMessage tono={aviso?.tono}>{aviso?.texto}</FormMessage>
    </div>
  );
}

function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = archivo.name;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

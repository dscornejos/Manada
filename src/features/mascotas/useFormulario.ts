"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition, type FormEvent } from "react";
import { ArchivoNoValido } from "./archivos";
import type { Estado } from "./modelo";

const nada = () => () => {};

/**
 * Envía sin que React vacíe el formulario: ante un error, todo lo escrito (y el
 * archivo elegido) sigue ahí.
 */
export function useFormulario(
  enviar: (formData: FormData) => Promise<Estado>,
  { vaciarAlGuardar = false } = {},
) {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>({});
  const [enviando, iniciar] = useTransition();
  // Antes de hidratar, el botón queda desactivado para no enviar "a mano".
  const listo = useSyncExternalStore(
    nada,
    () => true,
    () => false,
  );

  function onSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    // Una fecha a medias llega como "" y borraría la que ya estaba guardada.
    const incompletos = Array.from(formulario.elements).filter(
      (c): c is HTMLInputElement => c instanceof HTMLInputElement && c.validity.badInput,
    );
    if (incompletos.length > 0) {
      incompletos[0].focus();
      setEstado({
        errores: Object.fromEntries(incompletos.map((c) => [c.name, "Completa la fecha."])),
      });
      return;
    }
    setEstado({});
    iniciar(async () => {
      let resultado: Estado;
      try {
        resultado = await enviar(datos);
      } catch (error) {
        console.error(error);
        resultado = {
          mensaje:
            error instanceof ArchivoNoValido
              ? error.message
              : "No pudimos guardar. Revisa tu conexión e inténtalo otra vez.",
        };
      }
      iniciar(() => {
        setEstado(resultado);
        if (resultado.ok && vaciarAlGuardar) formulario.reset();
        // Reemplaza el formulario: "atrás" no debe volver a uno ya enviado.
        if (resultado.ir) router.replace(resultado.ir);
      });
      if (resultado.errores) {
        // Lleva el foco al primer campo con error.
        const primero = Object.keys(resultado.errores)[0];
        formulario.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus();
      }
    });
  }

  return { estado, enviando, props: { method: "post", noValidate: true, onSubmit }, listo };
}

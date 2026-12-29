"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { crearInvitacion } from "./accionesPersonas";
import { ElegirRol } from "./ElegirRol";
import { INVITADO, ROLES_INVITABLES } from "./roles";

type RolInvitable = (typeof ROLES_INVITABLES)[number];

/** Contenido de la hoja para invitar: un toque crea el link y abre el menú para enviarlo. */
export function Invitar({ petId, mascota }: { petId: string; mascota: string }) {
  const [rol, setRol] = useState<RolInvitable>("caregiver");
  const [eligiendo, setEligiendo] = useState(false);
  // Un link por rol: volver a tocar envía el mismo, no crea otro.
  const [links, setLinks] = useState<Partial<Record<RolInvitable, string>>>({});
  const [aMano, setAMano] = useState(false);
  const [error, setError] = useState<string>();
  const [aviso, setAviso] = useState<string>();
  const [creando, empezar] = useTransition();
  const mensaje = `Te invito a cuidar a ${mascota} en Manada.`;

  function conLink(usar: (link: string) => Promise<void>) {
    setError(undefined);
    setAviso(undefined);
    empezar(async () => {
      try {
        let link = links[rol];
        if (!link) {
          const resultado = await crearInvitacion(petId, rol);
          if (!resultado.ok) return setError(resultado.error);
          link = `${window.location.origin}/invitacion/${resultado.codigo}`;
          setLinks((antes) => ({ ...antes, [rol]: link }));
        }
        await usar(link);
      } catch {
        setError("No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.");
      }
    });
  }

  async function copiar(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setAviso("Link copiado. Ya puedes pegarlo en un mensaje.");
    } catch {
      setAMano(true);
    }
  }

  async function enviar(link: string) {
    // Algunos navegadores de escritorio no tienen menú para compartir.
    if (!navigator.share) return copiar(link);
    try {
      await navigator.share({ text: mensaje, url: link });
      setAviso("Listo. Cuando acepte, aparecerá en la lista de personas.");
    } catch (motivo) {
      const { name } = motivo as Error;
      // Cerrar el menú sin elegir nada no es un error.
      if (name === "AbortError") return;
      // Con internet lento, el celular olvida el toque y pide otro.
      if (name === "NotAllowedError") return setAviso("El link está listo. Toca otra vez para enviarlo.");
      await copiar(link);
    }
  }

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        conLink(enviar);
      }}
      className="flex flex-col gap-4"
    >
      {eligiendo ? (
        <ElegirRol
          titulo="¿Qué podrá hacer?"
          opciones={ROLES_INVITABLES}
          valor={rol}
          onChange={(nuevo) => {
            setRol(nuevo as RolInvitable);
            setAMano(false);
            setAviso(undefined);
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-list bg-ground py-1 pl-4">
          <p className="min-w-0 flex-1 basis-44 py-1">{INVITADO[rol].resumen}</p>
          <Button variant="quiet" aria-label="Cambiar lo que podrá hacer" onClick={() => setEligiendo(true)}>
            Cambiar
          </Button>
        </div>
      )}
      <div>
        <p className="text-sm text-muted">Tu mensaje</p>
        <p className="mt-1 rounded-list bg-ground px-4 py-3 break-words">
          {mensaje} <span className="text-muted">Y el link para entrar.</span>
        </p>
      </div>
      {aMano && links[rol] && (
        <Field
          label="Link de la invitación"
          hint="No pudimos copiarlo. Mantenlo presionado y cópialo a mano."
          readOnly
          value={links[rol]}
          onFocus={(evento) => evento.target.select()}
        />
      )}
      <FormMessage>{error}</FormMessage>
      <FormMessage tono="ok">{aviso}</FormMessage>
      <Button type="submit" disabled={creando}>
        {creando ? "Un momento…" : "Enviar invitación"}
      </Button>
      <Button variant="secondary" disabled={creando} onClick={() => conLink(copiar)}>
        Copiar link
      </Button>
      <p className="text-center text-sm text-muted">Sirve para una persona y vence en 7 días.</p>
    </form>
  );
}

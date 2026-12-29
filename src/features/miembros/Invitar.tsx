"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { crearInvitacion } from "./accionesPersonas";
import { comoAcceso, ElegirPlazo, plazoInicial } from "./ElegirPlazo";
import { ElegirRol } from "./ElegirRol";
import { INVITADO, ROLES_INVITABLES } from "./roles";

type RolInvitable = (typeof ROLES_INVITABLES)[number];

/** Contenido de la hoja para invitar: un toque crea el link y abre el menú para enviarlo. */
export function Invitar({ petId, mascota, hoy }: { petId: string; mascota: string; hoy: string }) {
  const [rol, setRol] = useState<RolInvitable>("caregiver");
  const [plazo, setPlazo] = useState(() => plazoInicial(hoy));
  const [eligiendo, setEligiendo] = useState(false);
  // Un link por cada acceso elegido: volver a tocar envía el mismo; con otro rol o fechas, crea otro.
  const [links, setLinks] = useState<Record<string, string>>({});
  const [aMano, setAMano] = useState(false);
  const [error, setError] = useState<string>();
  const [aviso, setAviso] = useState<string>();
  const [creando, empezar] = useTransition();
  const acceso = { rol, ...comoAcceso(plazo) };
  const clave = JSON.stringify(plazo.porDias ? acceso : rol);
  const mensaje = `Te invito a cuidar a ${mascota} en Manada.`;

  /** Con otro acceso, lo que se dijo del link anterior ya no vale. */
  function alCambiar() {
    setAMano(false);
    setAviso(undefined);
    setError(undefined);
  }

  function conLink(usar: (link: string) => Promise<void>) {
    setError(undefined);
    setAviso(undefined);
    empezar(async () => {
      try {
        let link = links[clave];
        if (!link) {
          const resultado = await crearInvitacion(petId, acceso);
          if (!resultado.ok) return setError(resultado.error);
          link = `${window.location.origin}/invitacion/${resultado.codigo}`;
          setLinks((antes) => ({ ...antes, [clave]: link }));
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
            alCambiar();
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
      <ElegirPlazo
        valor={plazo}
        onChange={(nuevo) => {
          setPlazo(nuevo);
          alCambiar();
        }}
        hoy={hoy}
      />
      <div>
        <p className="text-sm text-muted">Tu mensaje</p>
        <p className="mt-1 rounded-list bg-ground px-4 py-3 break-words">
          {mensaje} <span className="text-muted">Y el link para entrar.</span>
        </p>
      </div>
      {aMano && links[clave] && (
        <Field
          label="Link de la invitación"
          hint="No pudimos copiarlo. Mantenlo presionado y cópialo a mano."
          readOnly
          value={links[clave]}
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
      <p className="text-center text-sm text-muted">
        Sirve para una persona y vence en 7 días{plazo.porDias && ", o antes si el acceso termina"}.
      </p>
    </form>
  );
}

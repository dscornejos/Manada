"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { crearInvitacion } from "./accionesPersonas";
import { comoAcceso, ElegirPlazo, plazoInicial } from "./ElegirPlazo";
import { ElegirRol } from "./ElegirRol";
import { ROL, ROLES_INVITABLES, textoPlazo, type Rol } from "./roles";

/** Contenido de la hoja para invitar: primero el rol y, si hace falta, las fechas; luego el link listo para enviar. */
export function Invitar({ petId, mascota, hoy }: { petId: string; mascota: string; hoy: string }) {
  const [rol, setRol] = useState<Rol>("caregiver");
  const [plazo, setPlazo] = useState(() => plazoInicial(hoy));
  const [link, setLink] = useState<string>();
  const [error, setError] = useState<string>();
  const [aviso, setAviso] = useState<string>();
  const [creando, empezar] = useTransition();

  function crear() {
    setError(undefined);
    empezar(async () => {
      try {
        const resultado = await crearInvitacion(petId, { rol, ...comoAcceso(plazo) });
        if (resultado.ok) setLink(`${window.location.origin}/invitacion/${resultado.codigo}`);
        else setError(resultado.error);
      } catch {
        setError("No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.");
      }
    });
  }

  async function copiar() {
    setError(undefined);
    setAviso(undefined);
    try {
      await navigator.clipboard.writeText(link!);
      setAviso("Link copiado. Ya puedes pegarlo en un mensaje.");
    } catch {
      setError("No pudimos copiarlo. Mantén presionado el link y cópialo a mano.");
    }
  }

  async function compartir() {
    // Algunos navegadores de escritorio no tienen menú para compartir.
    if (!navigator.share) return copiar();
    try {
      await navigator.share({ text: `Te invito a cuidar a ${mascota} en Manada.`, url: link });
    } catch (motivo) {
      // Cerrar el menú sin elegir nada no es un error.
      if ((motivo as Error).name !== "AbortError") await copiar();
    }
  }

  if (!link) {
    return (
      <form
        onSubmit={(evento) => {
          evento.preventDefault();
          crear();
        }}
        className="flex flex-col gap-4"
      >
        <ElegirRol
          titulo="¿Qué podrá hacer?"
          opciones={ROLES_INVITABLES}
          valor={rol}
          onChange={setRol}
        />
        <ElegirPlazo valor={plazo} onChange={setPlazo} hoy={hoy} />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" disabled={creando}>
          {creando ? "Creando…" : "Crear link"}
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Field
        label={`Link para entrar como ${ROL[rol].nombre}`}
        hint={
          plazo.porDias
            ? `Da acceso ${textoPlazo(plazo)}. Sirve una sola vez y vence en 7 días, o antes si el acceso termina. Guárdalo ahora: no volverá a mostrarse.`
            : "Sirve una sola vez y vence en 7 días. Guárdalo ahora: no volverá a mostrarse."
        }
        readOnly
        autoFocus
        value={link}
        onFocus={(evento) => evento.target.select()}
      />
      <FormMessage>{error}</FormMessage>
      <FormMessage tono="ok">{aviso}</FormMessage>
      <Button onClick={() => void compartir()}>Compartir link</Button>
      <Button variant="secondary" onClick={() => void copiar()}>
        Copiar link
      </Button>
    </div>
  );
}

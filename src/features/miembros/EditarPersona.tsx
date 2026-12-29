"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { cambiarAcceso, retirarPersona, type Resultado } from "./accionesPersonas";
import { comoAcceso, ElegirPlazo, plazoInicial } from "./ElegirPlazo";
import { ElegirRol } from "./ElegirRol";
import type { Persona } from "./personas";
import { ROL, ROLES } from "./roles";

const SIN_CONEXION = "No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.";

/** Contenido de la hoja con la que un dueño cambia el rol o las fechas de alguien o lo retira. */
export function EditarPersona({
  petId,
  mascota,
  persona,
  hoy,
  onListo,
}: {
  petId: string;
  mascota: string;
  persona: Persona;
  hoy: string;
  onListo: (aviso: string) => void;
}) {
  const [rol, setRol] = useState(persona.rol);
  const inicial = plazoInicial(hoy, persona.plazo, persona.indicaciones);
  const [plazo, setPlazo] = useState(inicial);
  const cambio = rol !== persona.rol || JSON.stringify(plazo) !== JSON.stringify(inicial);
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string>();
  const [ocupado, empezar] = useTransition();

  function enviar(accion: () => Promise<Resultado>, aviso: string) {
    setError(undefined);
    empezar(async () => {
      try {
        const resultado = await accion();
        if (resultado.ok) onListo(aviso);
        else setError(resultado.error);
      } catch {
        setError(SIN_CONEXION);
      }
    });
  }

  if (confirmando) {
    return (
      <div className="flex flex-col gap-4">
        <p>
          {persona.nombre} dejará de ver a {mascota} y sus cuidados pendientes quedarán sin
          responsable. Lo que ya registró se conserva.
        </p>
        <FormMessage>{error}</FormMessage>
        <Button
          autoFocus
          disabled={ocupado}
          onClick={() =>
            enviar(
              () => retirarPersona(petId, persona.id),
              `Retiraste a ${persona.nombre}. Ya no puede ver a ${mascota}.`,
            )
          }
        >
          {ocupado ? "Retirando…" : `Sí, retirar a ${persona.nombre}`}
        </Button>
        <Button variant="secondary" disabled={ocupado} onClick={() => setConfirmando(false)}>
          No, volver
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        enviar(
          () => cambiarAcceso(petId, persona.id, { rol, ...comoAcceso(plazo) }),
          persona.soyYo
            ? `Tu rol ahora es ${ROL[rol].nombre}.`
            : rol === persona.rol
              ? `Guardaste los cambios de ${persona.nombre}.`
              : `El rol de ${persona.nombre} ahora es ${ROL[rol].nombre}.`,
        );
      }}
      className="flex flex-col gap-4"
    >
      <ElegirRol titulo="Rol" opciones={ROLES} valor={rol} onChange={setRol} />
      {!persona.soyYo && rol !== "owner" && (
        <ElegirPlazo valor={plazo} onChange={setPlazo} hoy={hoy} />
      )}
      {persona.soyYo && rol !== "owner" && (
        <FormMessage tono="info">
          Para volver a ser dueño tendrás que pedírselo a otro dueño.
        </FormMessage>
      )}
      <FormMessage>{error}</FormMessage>
      <Button type="submit" disabled={ocupado || !cambio}>
        {ocupado ? "Guardando…" : "Guardar cambios"}
      </Button>
      {!persona.soyYo && (
        <Button
          variant="quiet"
          disabled={ocupado}
          onClick={() => {
            setError(undefined);
            setConfirmando(true);
          }}
        >
          Retirar a {persona.nombre}
        </Button>
      )}
    </form>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { FormMessage } from "@/components/FormMessage";
import { cambiarRol, retirarPersona, type Resultado } from "./accionesPersonas";
import { ElegirRol } from "./ElegirRol";
import type { Persona } from "./personas";
import { ROL, ROLES } from "./roles";

const SIN_CONEXION = "No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.";

/** Contenido de la hoja con la que un dueño cambia el rol de alguien o lo retira. */
export function EditarPersona({
  petId,
  mascota,
  persona,
  onListo,
}: {
  petId: string;
  mascota: string;
  persona: Persona;
  onListo: (aviso: string) => void;
}) {
  const [rol, setRol] = useState(persona.rol);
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
          () => cambiarRol(petId, persona.id, rol),
          persona.soyYo
            ? `Tu rol ahora es ${ROL[rol].nombre}.`
            : `El rol de ${persona.nombre} ahora es ${ROL[rol].nombre}.`,
        );
      }}
      className="flex flex-col gap-4"
    >
      <ElegirRol titulo="Rol" opciones={ROLES} valor={rol} onChange={setRol} />
      {persona.soyYo && rol !== "owner" && (
        <FormMessage tono="info">
          Para volver a ser dueño tendrás que pedírselo a otro dueño.
        </FormMessage>
      )}
      <FormMessage>{error}</FormMessage>
      <Button type="submit" disabled={ocupado || rol === persona.rol}>
        {ocupado ? "Guardando…" : "Guardar rol"}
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

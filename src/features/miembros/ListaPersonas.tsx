"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { List, ListRow } from "@/components/Card";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { anularInvitacion } from "./accionesPersonas";
import { EditarPersona } from "./EditarPersona";
import { Invitar } from "./Invitar";
import type { DatosPersonas, Persona } from "./personas";
import { diaCorto, momentoDe, ROL, textoPlazo } from "./roles";

type Hoja = { tipo: "invitar" } | { tipo: "persona"; persona: Persona };

/** "Cuidador, del 3 al 5 de enero" */
function detalle({ rol, plazo }: Persona, hoy: string) {
  if (!plazo) return ROL[rol].nombre;
  return momentoDe(plazo, hoy) === "despues"
    ? `${ROL[rol].nombre}. Su acceso terminó el ${diaCorto(plazo.hasta)}`
    : `${ROL[rol].nombre}, ${textoPlazo(plazo)}`;
}

export function ListaPersonas({
  mascota,
  miRol,
  hoy,
  personas,
  pendientes,
  invitarAlAbrir = false,
}: Omit<DatosPersonas, "mascota"> & {
  mascota: { id: string; nombre: string };
  /** Los primeros pasos traen directo a la hoja de invitar. */
  invitarAlAbrir?: boolean;
}) {
  const esDueno = miRol === "owner";
  const [hoja, setHoja] = useState<Hoja | undefined>(
    esDueno && invitarAlAbrir ? { tipo: "invitar" } : undefined,
  );
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error"; texto: string }>();
  const [anulando, empezar] = useTransition();
  const mensajeRef = useRef<HTMLDivElement>(null);

  // El botón que abrió la hoja puede haber desaparecido: el foco va al resultado.
  function avisar(tono: "ok" | "error", texto: string) {
    setMensaje({ tono, texto });
    requestAnimationFrame(() => mensajeRef.current?.focus());
  }

  function anular(id: string) {
    setMensaje(undefined);
    empezar(async () => {
      try {
        const resultado = await anularInvitacion(mascota.id, id);
        if (resultado.ok) avisar("ok", "Link anulado. Ya nadie puede usarlo.");
        else avisar("error", resultado.error);
      } catch {
        avisar("error", "No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div ref={mensajeRef} tabIndex={-1} className="empty:hidden">
        {mensaje && <FormMessage tono={mensaje.tono}>{mensaje.texto}</FormMessage>}
      </div>

      <List aria-label={`Personas que cuidan a ${mascota.nombre}`}>
        {personas.map((persona) => (
          <ListRow
            key={persona.id}
            title={
              <span className="break-words">
                {persona.nombre}
                {persona.soyYo && <span className="font-normal text-muted"> (tú)</span>}
              </span>
            }
            detail={detalle(persona, hoy)}
            trailing={
              esDueno && (
                <Button
                  variant="quiet"
                  className="-mr-3 px-3"
                  aria-label={`Cambiar a ${persona.nombre}`}
                  onClick={() => {
                    setMensaje(undefined);
                    setHoja({ tipo: "persona", persona });
                  }}
                >
                  Cambiar
                </Button>
              )
            }
          />
        ))}
      </List>

      {esDueno && personas.length === 1 && (
        <p className="text-muted">
          Por ahora solo tú cuidas a {mascota.nombre}. Invita a tu familia con un link.
        </p>
      )}

      {esDueno ? (
        <Button
          onClick={() => {
            setMensaje(undefined);
            setHoja({ tipo: "invitar" });
          }}
        >
          Invitar a alguien
        </Button>
      ) : (
        <p className="text-sm text-muted">Solo un dueño puede invitar o cambiar roles.</p>
      )}

      {pendientes.length > 0 && (
        <section aria-labelledby="pendientes" className="mt-4 flex flex-col gap-2">
          <h2 id="pendientes">Links sin usar</h2>
          <List>
            {pendientes.map((invitacion) => (
              <ListRow
                key={invitacion.id}
                title={ROL[invitacion.rol].nombre}
                detail={
                  invitacion.plazo
                    ? `Acceso ${textoPlazo(invitacion.plazo)}. El link vence el ${invitacion.vence}`
                    : `Vence el ${invitacion.vence}`
                }
                trailing={
                  <Button
                    variant="quiet"
                    className="-mr-3 px-3"
                    disabled={anulando}
                    aria-label={`Anular link de ${ROL[invitacion.rol].nombre} que vence el ${invitacion.vence}`}
                    onClick={() => anular(invitacion.id)}
                  >
                    Anular
                  </Button>
                }
              />
            ))}
          </List>
        </section>
      )}

      <Sheet
        open={hoja !== undefined}
        onClose={() => setHoja(undefined)}
        title={hoja?.tipo === "persona" ? hoja.persona.nombre : `Invitar a cuidar a ${mascota.nombre}`}
      >
        {hoja?.tipo === "invitar" && <Invitar petId={mascota.id} mascota={mascota.nombre} hoy={hoy} />}
        {hoja?.tipo === "persona" && (
          <EditarPersona
            petId={mascota.id}
            mascota={mascota.nombre}
            persona={hoja.persona}
            hoy={hoy}
            onListo={(aviso) => {
              setHoja(undefined);
              avisar("ok", aviso);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}

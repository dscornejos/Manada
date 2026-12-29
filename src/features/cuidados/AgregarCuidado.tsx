"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Icono } from "@/components/Icono";
import { Sheet } from "@/components/Sheet";
import { ETIQUETA_TIPO } from "./plantillas";

/** Abre los tipos de cuidado; al elegir uno, la mascota y la fecha ya van puestas. */
export function AgregarCuidado({
  mascota,
  dia,
  fecha,
}: {
  mascota: { id: string; nombre: string };
  dia: string;
  /** El día en palabras: "lunes 28 de diciembre". */
  fecha: string;
}) {
  const [abierta, setAbierta] = useState(false);

  return (
    <>
      <Button
        variant="quiet"
        className="min-h-13 w-full justify-start! text-left! rounded-none! border-t border-line px-4! no-underline! -outline-offset-3"
        onClick={() => setAbierta(true)}
      >
        <Icono nombre="mas" className="size-5" />
        Agregar para {mascota.nombre}
      </Button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} title={`Agregar para ${mascota.nombre}`}>
        <p className="mb-4 text-muted">Para el {fecha}. Elige qué quieres anotar.</p>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-3 sm:grid-cols-2">
          {Object.entries(ETIQUETA_TIPO).map(([tipo, nombre]) => (
            <li key={tipo} className="flex">
              <ButtonLink
                variant="secondary"
                className="w-full"
                href={`/cuidados/nuevo?${new URLSearchParams({ mascota: mascota.id, fecha: dia, tipo })}`}
              >
                {tipo === "other" ? "Otro cuidado" : nombre}
              </ButtonLink>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

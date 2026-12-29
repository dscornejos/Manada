"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Icono } from "@/components/Icono";

const trazo = {
  viewBox: "0 0 24 24",
  "aria-hidden": true,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const Compartir = ({ className = "size-7" }) => (
  <svg {...trazo} className={className}>
    <path d="M12 15V3.5M8 7l4-3.5L16 7M8 10.5H6v10h12v-10h-2" />
  </svg>
);

/** Rodea lo que hay que tocar. */
const Aqui = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center justify-center rounded-button border-3 border-collar-azul bg-surface px-3 py-2 font-semibold">
    {children}
  </span>
);

const PASOS: { titulo: string; dibujo: ReactNode; ayuda: ReactNode; seguir: string }[] = [
  {
    titulo: "Toca Compartir",
    dibujo: (
      <div className="flex items-center gap-3 rounded-full bg-ground p-2 pl-4 text-muted">
        <span className="min-w-0 flex-1 truncate text-center">la página de la app</span>
        <span className="flex size-13 shrink-0 items-center justify-center rounded-full border-3 border-collar-azul bg-surface text-ink">
          <Compartir />
        </span>
      </div>
    ),
    ayuda: (
      <>
        Es el cuadrado con una flecha hacia arriba, en Safari. ¿No lo ves? Toca primero el botón{" "}
        <strong className="text-ink">···</strong>. Si llegaste desde WhatsApp u otra app, elige antes{" "}
        <strong className="text-ink">Abrir en Safari</strong>.
      </>
    ),
    seguir: "Ya lo toqué",
  },
  {
    titulo: "Elige Agregar a inicio",
    dibujo: (
      <div className="flex flex-col gap-2 rounded-list bg-ground p-3">
        <span className="px-3 text-muted">Copiar</span>
        <Aqui>
          <span className="flex-1">Agregar a inicio</span>
          <Icono nombre="mas" className="size-5" />
        </Aqui>
        <span className="px-3 text-muted">Agregar a favoritos</span>
      </div>
    ),
    ayuda: "Desliza la lista hacia arriba hasta encontrarlo.",
    seguir: "Ya lo elegí",
  },
  {
    titulo: "Toca Agregar",
    dibujo: (
      <div className="flex flex-col gap-3 rounded-list bg-ground p-3">
        <div className="flex items-center justify-between">
          <span className="text-muted">Cancelar</span>
          <Aqui>Agregar</Aqui>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span>Abrir como app web</span>
          <span className="flex h-7 w-12 shrink-0 items-center justify-end rounded-full bg-collar-verde p-1">
            <span className="size-5 rounded-full bg-surface" />
          </span>
        </div>
      </div>
    ),
    ayuda: (
      <>
        Si aparece <strong className="text-ink">Abrir como app web</strong>, déjalo activado.
      </>
    ),
    seguir: "Ya la agregué",
  },
  {
    titulo: "Abre la app desde su ícono",
    dibujo: (
      <div className="flex justify-center rounded-list bg-ground p-5">
        <span className="flex flex-col items-center gap-2">
          <span className="flex size-16 items-center justify-center rounded-button bg-primary text-on-primary outline-3 outline-offset-3 outline-collar-azul">
            <Icono nombre="mascotas" className="size-9" />
          </span>
          <span className="text-sm">Manada</span>
        </span>
      </div>
    ),
    ayuda: "Está en tu pantalla de inicio. Te pedirá entrar otra vez y después te preguntará si quieres avisos.",
    seguir: "",
  },
];

/** Instalar la app en iPhone, un paso por pantalla. Volver de Safari no pierde el paso. */
export function GuiaIphone() {
  const [paso, setPaso] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primera = useRef(true);
  const actual = PASOS[paso];

  // Al cambiar de paso, el foco va a su título para que también se escuche.
  useEffect(() => {
    if (primera.current) primera.current = false;
    else titulo.current?.focus();
  }, [paso]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-muted">
          Paso {paso + 1} de {PASOS.length}
        </p>
        <h2 ref={titulo} tabIndex={-1} className="text-3xl outline-none">
          {actual.titulo}
        </h2>
        {paso === 0 && (
          <p className="mt-1 text-muted">
            En iPhone y iPad, los avisos solo llegan si la app está en tu pantalla de inicio.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4 rounded-list bg-surface p-4">
        <div aria-hidden="true">{actual.dibujo}</div>
        <p className="text-muted">{actual.ayuda}</p>
      </div>

      {paso < PASOS.length - 1 && (
        <div>
          <p className="font-semibold">Después</p>
          <ol start={paso + 2} className="mt-2">
            {PASOS.slice(paso + 1).map((p, i) => (
              <li key={p.titulo} className="flex min-h-13 items-center gap-3 border-t border-line">
                <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-field text-sm font-bold">
                  {paso + 2 + i}
                </span>
                {p.titulo}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {actual.seguir && <Button onClick={() => setPaso(paso + 1)}>{actual.seguir}</Button>}
        {paso > 0 && (
          <Button variant="secondary" onClick={() => setPaso(paso - 1)}>
            Volver al paso {paso}
          </Button>
        )}
        <ButtonLink href="/hoy" variant="quiet">
          {actual.seguir ? "Hacerlo después" : "Seguir en Safari"}
        </ButtonLink>
      </div>
    </div>
  );
}

"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { cx } from "@/components/cx";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import type { Resultado } from "./acciones";
import { marcarVarios } from "./accionesVarios";
import { MAXIMO_JUNTOS, nombrarElegidos, separarAtrasados } from "./atrasados";
import { SIN_CONEXION, useEjecutar } from "./Avisos";
import type { Evento } from "./datos";
import { esDeSalud } from "./plantillas";

export type AtrasadoParaElegir = Pick<Evento, "id" | "plan_id" | "due_on" | "due_time" | "plan"> & {
  /** "El lunes 21 de diciembre a las 8:00 a. m." */
  cuando: string;
  responsable: string | null;
};

type Elegir = (ids: string[], si: boolean) => void;

function BotonGrupo({ ids, elegidos, elegir, que }: { ids: string[]; elegidos: ReadonlySet<string>; elegir: Elegir; que: string }) {
  const todos = ids.every((id) => elegidos.has(id));
  return (
    <button
      type="button"
      onClick={() => elegir(ids, !todos)}
      className="min-h-11 shrink-0 cursor-pointer font-semibold underline underline-offset-4"
    >
      {todos ? "Quitar" : "Elegir"} {que}
    </button>
  );
}

function PlanAtrasado({ veces, elegidos, elegir }: { veces: AtrasadoParaElegir[]; elegidos: ReadonlySet<string>; elegir: Elegir }) {
  const { title } = veces[0].plan;
  const casilla = (e: AtrasadoParaElegir, conTitulo: boolean) => (
    <label key={e.id} className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
      <input
        type="checkbox"
        checked={elegidos.has(e.id)}
        onChange={(evento) => elegir([e.id], evento.target.checked)}
        className="size-6 shrink-0 accent-primary"
      />
      <span className="min-w-0">
        {conTitulo && <span className="block font-semibold break-words">{title}</span>}
        <span className={cx("block", conTitulo && "text-sm text-muted")}>
          {e.cuando}
          {e.responsable && (conTitulo ? `. ${e.responsable}` : <span className="block text-sm text-muted">{e.responsable}</span>)}
        </span>
      </span>
    </label>
  );
  if (veces.length === 1) return casilla(veces[0], true);
  return (
    <fieldset className="py-1.5">
      <legend className="float-left w-full font-semibold break-words">{title}</legend>
      <div className="clear-both">
        <BotonGrupo ids={veces.map((e) => e.id)} elegidos={elegidos} elegir={elegir} que={`las ${veces.length} veces`} />
        {veces.map((e) => casilla(e, false))}
      </div>
    </fieldset>
  );
}

/** Elige varios atrasados de una mascota y los marca o los omite juntos. Nada viene elegido. */
export function MarcarVarios({ mascota, eventos }: { mascota: string; eventos: AtrasadoParaElegir[] }) {
  const ejecutar = useEjecutar();
  const idSalud = useId();
  const [abierta, setAbierta] = useState(false);
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());
  const [confirmando, setConfirmando] = useState(false);
  // Al volver de confirmar, el foco sigue en el botón que abrió la pregunta.
  const [volvio, setVolvio] = useState(false);
  const [error, setError] = useState<string>();
  const [ocupado, iniciar] = useTransition();

  const { rutina, salud, vacunas } = separarAtrasados(eventos);
  // Otra persona pudo marcar algo mientras la hoja estaba abierta.
  const elegidos = [...rutina, ...salud].flat().filter((e) => marcados.has(e.id));
  const deSalud = elegidos.filter((e) => esDeSalud(e.plan.kind));
  const n = elegidos.length;

  const elegir: Elegir = (ids, si) => {
    setError(undefined);
    setMarcados((antes) => {
      const nuevos = new Set(antes);
      for (const id of ids) {
        if (si) nuevos.add(id);
        else nuevos.delete(id);
      }
      return nuevos;
    });
  };

  const cerrar = () => {
    setAbierta(false);
    setConfirmando(false);
    setVolvio(false);
    setError(undefined);
  };

  const volver = () => {
    setConfirmando(false);
    setVolvio(true);
  };

  const guardar = (estado: "done" | "skipped") => {
    if (!n) return setError("Elige al menos un cuidado.");
    if (n > MAXIMO_JUNTOS) return setError(`Elige ${MAXIMO_JUNTOS} como máximo. Después sigues con los demás.`);
    if (estado === "done" && deSalud.length && !confirmando) return setConfirmando(true);
    setError(undefined);
    iniciar(async () => {
      let resultado: Resultado;
      try {
        resultado = await marcarVarios({ ids: elegidos.map((e) => e.id), estado });
      } catch (fallo) {
        if (fallo && typeof fallo === "object" && "digest" in fallo) throw fallo;
        resultado = SIN_CONEXION;
      }
      // Si nada cambió, la hoja sigue abierta con lo elegido: el aviso de abajo quedaría tapado.
      if (!resultado.ok && !resultado.deshacer) {
        volver();
        return setError(resultado.mensaje);
      }
      cerrar();
      setMarcados(new Set());
      await ejecutar(async () => resultado);
    });
  };

  return (
    <>
      <Button
        variant="quiet"
        className="-mr-2 min-h-11! px-2!"
        aria-label={`Marcar varios a la vez de ${mascota}`}
        onClick={() => setAbierta(true)}
      >
        Marcar varios a la vez
      </Button>
      <Sheet open={abierta} onClose={cerrar} title={confirmando ? "¿Seguro que se hicieron?" : `Atrasados de ${mascota}`}>
        {!abierta ? null : confirmando ? (
          <div className="flex flex-col gap-4">
            <p>
              Vas a marcar como hecho: <strong>{nombrarElegidos(deSalud)}</strong>. Los demás verán que ya está y no lo
              volverán a dar.
            </p>
            <p className="text-muted">Si no se hizo o tienes dudas, vuelve y quítalo de la lista.</p>
            <div className="flex flex-col gap-3">
              <Button autoFocus variant="secondary" disabled={ocupado} onClick={volver}>
                Volver a revisar
              </Button>
              <Button disabled={ocupado} onClick={() => guardar("done")}>
                {n === 1 ? "Sí, ya se hizo" : `Sí, los ${n} se hicieron`}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-muted">Elige cuáles y di si se hicieron o si los omites.</p>
            {rutina.length > 0 && (
              <div className="mt-2 divide-y divide-line">
                {rutina.length > 1 && (
                  <div>
                    <BotonGrupo
                      ids={rutina.flat().map((e) => e.id)}
                      elegidos={marcados}
                      elegir={elegir}
                      que={salud.length ? "todo lo que no es de salud" : "todos"}
                    />
                  </div>
                )}
                {rutina.map((veces) => (
                  <PlanAtrasado key={veces[0].plan_id} veces={veces} elegidos={marcados} elegir={elegir} />
                ))}
              </div>
            )}
            {salud.length > 0 && (
              <section aria-labelledby={idSalud} className="mt-4">
                <h3 id={idSalud} className="text-base">
                  Medicinas y salud
                </h3>
                <p className="text-sm text-muted">Marca solo lo que sabes que se hizo.</p>
                <div className="divide-y divide-line">
                  {salud.map((veces) => (
                    <PlanAtrasado key={veces[0].plan_id} veces={veces} elegidos={marcados} elegir={elegir} />
                  ))}
                </div>
              </section>
            )}
            {vacunas > 0 && (
              <p className="mt-4 text-sm text-muted">
                Las vacunas se marcan una por una en Hoy, para guardarlas bien en Salud.
              </p>
            )}
            <div className="sticky bottom-0 -mx-5 mt-4 flex flex-col gap-3 border-t border-line bg-surface px-5 py-3">
              <FormMessage>{error}</FormMessage>
              <Button autoFocus={volvio} disabled={ocupado} onClick={() => guardar("done")}>
                {n ? `Marcar como hechos (${n})` : "Marcar como hechos"}
              </Button>
              <Button variant="secondary" disabled={ocupado} onClick={() => guardar("skipped")}>
                {n ? `No se hicieron, omitir (${n})` : "No se hicieron, omitir"}
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}

"use client";

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { cx } from "@/components/cx";
import type { Resultado } from "./acciones";
import { deshacerVarios } from "./accionesVarios";
import { HojaVacuna } from "./GuardarVacuna";
import type { VacunaPorGuardar } from "./vacuna";

export const SIN_CONEXION: Resultado = {
  ok: false,
  mensaje: "No pudimos guardar el cambio. Revisa tu conexión e inténtalo otra vez.",
};

type Ejecutar = (accion: () => Promise<Resultado | void>) => Promise<boolean>;

const ContextoAvisos = createContext<Ejecutar>(async () => false);

/** Ejecuta una acción del servidor y muestra cómo terminó. true si salió bien. */
export const useEjecutar = () => useContext(ContextoAvisos);

/**
 * Muestra el resultado de cada acción encima de la barra inferior. También
 * actualiza la pantalla al volver a ella: otra persona pudo marcar algo.
 */
export function Avisos({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [aviso, setAviso] = useState<(Resultado & { vez: number }) | null>(null);
  const [vacuna, setVacuna] = useState<VacunaPorGuardar | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") startTransition(() => router.refresh());
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [router]);

  useEffect(() => {
    if (!aviso) return;
    // Si lo que se tocó ya no está, el foco no debe perderse.
    if (document.activeElement === document.body) caja.current?.focus({ preventScroll: true });
    if (!aviso.ok || aviso.fijo) return;
    // Para deshacer varios hace falta tiempo de leer cuántos fueron.
    const cuantos = aviso.deshacer?.length ?? 0;
    const reloj = setTimeout(() => setAviso(null), cuantos > 1 ? 30_000 : cuantos ? 10_000 : 6000);
    return () => clearTimeout(reloj);
  }, [aviso]);

  const ejecutar = useCallback<Ejecutar>(async (accion) => {
    let resultado: Resultado | void;
    try {
      resultado = await accion();
    } catch (error) {
      // redirect() también llega como error: Next debe recibirlo.
      if (error && typeof error === "object" && "digest" in error) throw error;
      resultado = SIN_CONEXION;
    }
    if (!resultado) return true;
    const final = resultado;
    startTransition(() => {
      setAviso({ ...final, vez: Date.now() });
      if (final.vacuna) setVacuna(final.vacuna);
    });
    return final.ok;
  }, []);

  return (
    <ContextoAvisos value={ejecutar}>
      {children}
      {vacuna && (
        <HojaVacuna key={vacuna.eventoId} vacuna={vacuna} onClose={() => setVacuna(null)} />
      )}
      <div
        ref={caja}
        tabIndex={-1}
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(--spacing(20)+env(safe-area-inset-bottom))] z-20 px-5 outline-none lg:bottom-6 lg:pl-61"
      >
        {aviso && (
          <div
            key={aviso.vez}
            className={cx(
              "pointer-events-auto mx-auto flex max-w-[37.5rem] flex-wrap items-center justify-between gap-x-3 rounded-button px-4 py-2 text-on-primary",
              aviso.ok ? "bg-ink" : "bg-danger",
            )}
          >
            <p className="max-h-[40dvh] min-w-0 flex-1 basis-32 overflow-y-auto break-words">{aviso.mensaje}</p>
            <div className="ml-auto flex min-w-0 flex-wrap justify-end">
              {aviso.deshacer && (
                <button
                  type="button"
                  onClick={() => {
                    const ids = aviso.deshacer!;
                    caja.current?.focus({ preventScroll: true });
                    setAviso({ ok: true, mensaje: "Deshaciendo…", vez: Date.now() });
                    startTransition(async () => {
                      await ejecutar(() => deshacerVarios(ids));
                    });
                  }}
                  className="min-h-11 cursor-pointer px-2 font-semibold underline underline-offset-4"
                >
                  Deshacer
                </button>
              )}
              <button
                type="button"
                onClick={() => setAviso(null)}
                className="min-h-11 cursor-pointer px-2 underline underline-offset-4"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </ContextoAvisos>
  );
}

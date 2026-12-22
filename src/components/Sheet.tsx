"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/** Hoja inferior en el celular y diálogo centrado en pantallas grandes. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (open && !dialogo.open) dialogo.showModal();
    if (!open && dialogo.open) dialogo.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={tituloId}
      onClose={onClose}
      onClick={(evento) => {
        // Un clic en el fondo llega con el propio <dialog> como destino.
        if (evento.target === evento.currentTarget) ref.current?.close();
      }}
      className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-[40rem] rounded-t-sheet bg-surface text-ink backdrop:bg-ink/50 sm:my-auto sm:w-[min(32rem,calc(100%-2rem))] sm:rounded-sheet"
    >
      <div className="px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={tituloId}>{title}</h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="min-h-11 min-w-11 cursor-pointer rounded-button px-2 underline underline-offset-4"
          >
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

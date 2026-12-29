import type { ReactNode } from "react";

/** El botón principal de un formulario largo, siempre a mano al pie del celular. */
export function BarraAccion({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap gap-3 border-t border-line bg-ground px-4 pt-3 pb-[calc(--spacing(3)+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:border-0 lg:p-0">
      {children}
    </div>
  );
}

import { Icono } from "@/components/Icono";

/** La página lleva puesto el collar del logo; la chapita se mece una vez al llegar. */
export function CollarDePortada() {
  return (
    <div className="flex flex-col items-center">
      <div className="w-full bg-collar-rojo pt-[calc(0.75rem+env(safe-area-inset-top))] text-center font-heading text-2xl font-bold text-on-rojo">
        Manada
      </div>
      <svg
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="-mt-px h-10 w-full text-collar-rojo lg:h-20"
      >
        <path d="M0 0H100Q50 38 0 0Z" fill="currentColor" />
      </svg>
      <span
        aria-hidden="true"
        className="-mt-4 flex origin-top animate-chapita flex-col items-center lg:-mt-5"
      >
        <span className="size-4 rounded-full border-[3px] border-ink" />
        <span className="-mt-1.5 flex size-16 items-center justify-center rounded-full border-[3px] border-ground bg-ink text-on-primary lg:size-20">
          <Icono nombre="listo" grosor={3} className="size-9 lg:size-11" />
        </span>
      </span>
    </div>
  );
}

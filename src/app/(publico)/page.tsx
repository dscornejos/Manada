import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { TarjetaMascota, type CollarColor } from "@/components/Collar";
import { List, ListRow } from "@/components/Card";
import { Logo } from "@/components/Logo";

type Cuidado = { titulo: string; detalle: string; hecho: boolean };

// Ejemplo inventado para mostrar la pantalla Hoy.
const EJEMPLO: { nombre: string; color: CollarColor; cuidados: Cuidado[] }[] = [
  {
    nombre: "Toby",
    color: "azul",
    cuidados: [
      { titulo: "Desayuno", detalle: "Lo dio Rosa a las 7:05 a. m.", hecho: true },
      { titulo: "Paseo de la tarde", detalle: "Le toca a Mateo a las 6:00 p. m.", hecho: false },
    ],
  },
  {
    nombre: "Misha",
    color: "mostaza",
    cuidados: [
      { titulo: "Pastilla", detalle: "La dio Lucía a las 8:30 a. m.", hecho: true },
      { titulo: "Cambiar la arena", detalle: "Todavía nadie", hecho: false },
    ],
  },
];

function Marca({ hecho }: { hecho: boolean }) {
  return (
    <span
      role="img"
      aria-label={hecho ? "Hecho" : "Pendiente"}
      className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 ${
        hecho ? "border-ink bg-ink text-on-primary" : "border-field"
      }`}
    >
      {hecho && (
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
          <path d="m3 8.5 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      )}
    </span>
  );
}

export default function PaginaBienvenida() {
  return (
    <main className="mx-auto w-full max-w-[40rem] px-5 pt-[calc(1rem+env(safe-area-inset-top))] lg:grid lg:max-w-5xl lg:grid-cols-2 lg:items-start lg:gap-16 lg:pt-16">
      <div className="lg:sticky lg:top-16">
        <Logo />
        <h1 className="mt-6 lg:mt-10 lg:text-5xl">Quién ya lo hizo, a la vista de todos</h1>
        <p className="mt-3 text-muted">
          Tu familia anota la comida, los paseos y las medicinas de cada mascota en un mismo lugar.
        </p>
        <div className="mt-8 hidden lg:block">
          <ButtonLink href="/entrar">Entrar a Manada</ButtonLink>
        </div>
      </div>

      <section aria-labelledby="ejemplo" className="mt-8 lg:mt-0">
        <h2 id="ejemplo" className="mb-4">
          Hoy en casa, un ejemplo
        </h2>
        <div className="flex flex-col gap-4 pb-6">
          {EJEMPLO.map((mascota) => (
            <TarjetaMascota key={mascota.nombre} nombre={mascota.nombre} color={mascota.color} as="h3">
              <List className="mt-2 rounded-none! border-t border-line">
                {mascota.cuidados.map((cuidado) => (
                  <ListRow
                    key={cuidado.titulo}
                    leading={<Marca hecho={cuidado.hecho} />}
                    title={cuidado.titulo}
                    detail={cuidado.detalle}
                  />
                ))}
              </List>
            </TarjetaMascota>
          ))}
        </div>
        <p className="pb-6 text-sm">
          <Link href="/privacidad" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Privacidad
          </Link>
        </p>
      </section>

      <div className="sticky bottom-0 -mx-5 border-t border-line bg-ground px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <ButtonLink href="/entrar" className="w-full">
          Entrar a Manada
        </ButtonLink>
      </div>
    </main>
  );
}

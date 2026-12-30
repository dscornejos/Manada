import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { CollarDePortada } from "@/features/presentacion/Collar";
import { Funciones } from "@/features/presentacion/Funciones";
import { Prueba } from "@/features/presentacion/Prueba";

export const metadata: Metadata = {
  title: { absolute: "Manada: cuida a tus mascotas en familia" },
  description:
    "Cada persona marca lo que ya hizo y todos lo ven: comida, paseos, medicinas, salud y gastos.",
};

const PASOS = [
  { titulo: "Entra con tu cuenta", texto: "Se abre en el navegador. Después puedes ponerla en la pantalla de inicio de tu celular." },
  { titulo: "Agrega a tu mascota", texto: "Elige su rutina: desayuno, cena, paseos o medicina, con su hora." },
  { titulo: "Invita a tu familia", texto: "Mándales un link. Desde ese momento todos ven qué falta y quién hizo qué." },
];

/** Quien ya tiene sesión no llega aquí: el proxy lo lleva a Hoy. */
export default function PaginaPresentacion() {
  return (
    <main>
      <CollarDePortada />
      <div className="mx-auto w-full max-w-[40rem] px-5 lg:max-w-5xl">
        <div className="mx-auto mt-5 max-w-[34rem] text-center">
          <h1 className="text-[min(var(--text-4xl),11vw)] lg:text-6xl">¿Ya le dieron de comer?</h1>
          <p className="mt-4 text-lg text-muted">
            Manada es una app para cuidar a tus mascotas en familia. Cada persona marca lo que ya
            hizo y todos lo ven.
          </p>
          <div className="mt-7 hidden lg:block">
            <ButtonLink href="/entrar">Entrar a Manada</ButtonLink>
          </div>
        </div>

        <section aria-labelledby="prueba" className="mt-10 lg:mx-auto lg:mt-14 lg:max-w-3xl">
          <h2 id="prueba" className="mb-1 text-center">
            Un día en casa
          </h2>
          <Prueba />
        </section>

        <div className="mt-16 lg:mt-24">
          <Funciones />
        </div>

        <section aria-labelledby="empezar" className="mt-16 lg:mt-24">
          <h2 id="empezar">Para empezar</h2>
          <ol className="mt-5 grid gap-6 lg:grid-cols-3 lg:gap-8">
            {PASOS.map((paso, i) => (
              <li key={paso.titulo} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink font-heading text-[--spacing(5)] font-bold text-on-primary"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3>{paso.titulo}</h3>
                  <p className="mt-1 text-muted">{paso.texto}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex max-w-[40rem] flex-col gap-3">
            <p>
              <strong>¿Te invitaron?</strong> Abre el link que te mandaron: te lleva directo a la
              mascota.
            </p>
            <p>
              <strong>Manada está en prueba.</strong> Quizá tu cuenta todavía no pueda entrar. Si
              te pasa, avísale a quien te mostró esta página.
            </p>
          </div>
          <div className="mt-8 hidden lg:block">
            <ButtonLink href="/entrar">Entrar a Manada</ButtonLink>
          </div>
        </section>

        <footer className="mt-14 border-t border-line py-6 text-sm text-muted">
          <p>
            Sin publicidad, y no vendemos tus datos. Las mascotas y las personas de esta página son
            un ejemplo.
          </p>
          <Link
            href="/privacidad"
            className="mt-1 inline-flex min-h-11 items-center text-ink underline underline-offset-4"
          >
            Privacidad
          </Link>
        </footer>
      </div>

      <div className="sticky bottom-0 border-t border-line bg-ground px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <ButtonLink href="/entrar" className="w-full">
          Entrar a Manada
        </ButtonLink>
      </div>
    </main>
  );
}

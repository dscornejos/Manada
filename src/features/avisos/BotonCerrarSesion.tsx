"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/Button";
import { quitarDispositivoPorEndpoint } from "./actions";
import { suscripcionActual } from "./navegador";

/** Quien sale no debe seguir recibiendo avisos de sus mascotas en este equipo. */
async function olvidarEsteDispositivo() {
  const suscripcion = await suscripcionActual();
  if (!suscripcion) return;
  // Las dos a la vez: si una falla, la otra igual corta los avisos aquí.
  await Promise.allSettled([
    suscripcion.unsubscribe(),
    quitarDispositivoPorEndpoint(suscripcion.endpoint),
  ]);
}

function Boton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" disabled={pending}>
      {pending ? "Cerrando sesión…" : "Cerrar sesión"}
    </Button>
  );
}

export function BotonCerrarSesion({ cerrarSesion }: { cerrarSesion: () => Promise<void> }) {
  async function salir() {
    // Con un tope, para que un navegador atascado no impida salir.
    await Promise.race([
      olvidarEsteDispositivo().catch((causa) => console.warn(causa)),
      new Promise((listo) => setTimeout(listo, 3000)),
    ]);
    await cerrarSesion();
  }

  return (
    <form action={salir}>
      <Boton />
    </form>
  );
}

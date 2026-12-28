import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { puedeEditar, type Contexto } from "./datos";

export function SinMascotas() {
  return (
    <EmptyState
      title="Primero, una mascota"
      action={<ButtonLink href="/mascotas/nueva">Agregar mascota</ButtonLink>}
    >
      Los cuidados se anotan para una mascota. Agrega la tuya o pide a tu familia que te invite.
    </EmptyState>
  );
}

export function SinCuidados({ ctx }: { ctx: Contexto }) {
  if (!ctx.mascotas.some(puedeEditar)) {
    return (
      <EmptyState title="Todavía no hay cuidados">
        Cuando un dueño o cuidador los anote, aquí verás qué toca y quién lo hizo.
      </EmptyState>
    );
  }
  return (
    <EmptyState
      title="Anota el primer cuidado"
      action={<ButtonLink href="/cuidados/nuevo">Nuevo cuidado</ButtonLink>}
    >
      Puede ser una vacuna, una pastilla diaria o el baño del mes. Aquí verás qué toca y quién lo hizo.
    </EmptyState>
  );
}

export function BotonNuevo({ ctx }: { ctx: Contexto }) {
  if (!ctx.mascotas.some(puedeEditar)) return null;
  return <ButtonLink href="/cuidados/nuevo" className="min-h-11!">Nuevo cuidado</ButtonLink>;
}

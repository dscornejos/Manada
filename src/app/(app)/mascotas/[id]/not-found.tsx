import { ButtonLink } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

export default function NoEncontrada() {
  return (
    <EmptyState
      as="h1"
      title="No encontramos esto"
      action={<ButtonLink href="/mascotas">Ver mis mascotas</ButtonLink>}
    >
      Puede que se haya borrado o que ya no tengas acceso.
    </EmptyState>
  );
}

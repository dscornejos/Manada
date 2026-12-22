import { Logo } from "@/components/Logo";

export default function Cargando() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 py-8">
      <Logo />
      <p role="status" className="text-muted">
        Abriendo la invitación…
      </p>
    </main>
  );
}

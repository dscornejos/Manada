import { ButtonLink } from "@/components/Button";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-5 py-16">
      <h1>No encontramos esta página</h1>
      <p className="text-muted">Puede que el enlace esté incompleto o que ya no exista.</p>
      <ButtonLink href="/">Ir al inicio</ButtonLink>
    </main>
  );
}

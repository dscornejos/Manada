import { FilaEnlace, List } from "@/components/Card";

export function EnlacesDeCuenta() {
  return (
    <section className="mt-6">
      <h2 className="mb-2 px-4 text-base">Tus datos</h2>
      <List>
        <FilaEnlace href="/privacidad" title="Cómo cuidamos tu privacidad" />
        <FilaEnlace href="/ajustes/cuenta" title="Borrar tu cuenta" />
      </List>
    </section>
  );
}

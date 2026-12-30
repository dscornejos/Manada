import type { Metadata } from "next";
import { Card, FilaEnlace, List } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { leerAjustesDeAvisos } from "@/features/avisos/datos";
import { FormularioHora } from "@/features/avisos/FormularioHora";
import { PanelCelular } from "@/features/avisos/PanelCelular";

export const metadata: Metadata = { title: "Avisos e instalación" };

export default async function PaginaAvisos() {
  const { hora, zona, porCorreo, dispositivos } = await leerAjustesDeAvisos();

  return (
    <>
      <PageHeader volver={{ href: "/ajustes", texto: "Volver a Ajustes" }} title="Avisos e instalación" />
      <div className="flex flex-col gap-8">
        <PanelCelular dispositivos={dispositivos} />
        <section aria-labelledby="calendario" className="flex flex-col gap-3">
          <h2 id="calendario">Avisos de tu calendario</h2>
          <List>
            <FilaEnlace
              href="/cuidados/calendario"
              title="Al calendario de tu celular"
              detail="Agrega tus cuidados y tu celular te avisa, aunque los avisos de Manada estén apagados."
            />
          </List>
        </section>
        <section aria-labelledby="hora" className="flex flex-col gap-3">
          <h2 id="hora">A qué hora avisarte</h2>
          {porCorreo && (
            <p className="text-muted">
              Si no podemos avisarte en un celular, te escribimos a tu correo.
            </p>
          )}
          <Card>
            <FormularioHora hora={hora} zona={zona} />
          </Card>
        </section>
      </div>
    </>
  );
}

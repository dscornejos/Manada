import { createHash } from "node:crypto";
import { aLas, cuando } from "@/features/cuidados/textos";
import { hoyEn } from "@/lib/fechas";

/** Un aviso reservado con `claim_reminders`. */
export type Aviso = {
  id: string;
  canal: "push" | "email";
  persona: string;
  correo: string | null;
  zona: string;
  mascota: string;
  evento: string;
  titulo: string;
  dia: string;
  hora: string | null;
};

/** Lo que espera `public/sw.js`. */
export type MensajePush = {
  title: string;
  body: string;
  url: string;
  tag: string;
  /** El cuidado que marca el botón "Ya lo hice". */
  marcar?: string;
};

export type Correo = {
  to: string;
  subject: string;
  text: string;
  html: string;
  messageId: string;
};

const ruta = (aviso: Aviso) => `/cuidados/evento/${aviso.evento}`;

/** "Toca hoy a las 8:00 p. m.: Pastilla", según el día de la persona. */
function queToca(aviso: Aviso, ahora: Date) {
  const hoy = hoyEn(aviso.zona, ahora);
  const hora = aviso.hora ? ` ${aLas(aviso.hora)}` : "";
  return `${aviso.dia < hoy ? "Tocaba" : "Toca"} ${cuando(aviso.dia, hoy)}${hora}: ${aviso.titulo}`;
}

export function avisoPush(aviso: Aviso, ahora: Date): MensajePush {
  return {
    title: aviso.mascota,
    body: queToca(aviso, ahora),
    url: ruta(aviso),
    tag: `cuidado-${aviso.evento}`,
    // Un aviso de días antes no lleva botón: un toque daría por hecho lo que aún no toca.
    ...(aviso.dia <= hoyEn(aviso.zona, ahora) && { marcar: aviso.evento }),
  };
}

const ENTIDADES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapar = (texto: string) => texto.replace(/[&<>"']/g, (letra) => ENTIDADES[letra]);

/** Un solo correo con todos los avisos de una persona. `app` es la dirección sin barra final. */
export function correoDe(avisos: Aviso[], app: string, ahora: Date): Correo {
  const [primero] = avisos;
  const asunto =
    avisos.length === 1
      ? `${primero.mascota}: ${primero.titulo}`
      : `Tienes ${avisos.length} cuidados por hacer`;
  const lineas = avisos.map((aviso) => ({
    mascota: aviso.mascota,
    texto: queToca(aviso, ahora),
    enlace: app + ruta(aviso),
  }));
  const pie = "Te escribimos porque no pudimos avisarte en un celular. Activa los avisos aquí:";
  const ajustes = `${app}/ajustes/avisos`;

  // Si un envío cortado se repite, muchos buzones descartan el segundo por este identificador.
  const huella = createHash("sha256")
    .update(avisos.map((aviso) => aviso.id).sort().join())
    .digest("hex")
    .slice(0, 32);

  return {
    to: primero.correo ?? "",
    subject: asunto.replace(/\s+/g, " "),
    text: [
      ...lineas.map((l) => `${l.mascota}. ${l.texto}\n${l.enlace}`),
      `${pie}\n${ajustes}`,
    ].join("\n\n"),
    html: [
      ...lineas.map(
        (l) =>
          `<p><strong>${escapar(l.mascota)}</strong><br>${escapar(l.texto)}<br>` +
          `<a href="${escapar(l.enlace)}">Ver y marcar como hecho</a></p>`,
      ),
      `<p>${pie} <a href="${escapar(ajustes)}">Ajustes de avisos</a></p>`,
    ].join("\n"),
    messageId: `<${huella}@${new URL(app).hostname}>`,
  };
}

import PDFDocument from "pdfkit";
import { PIE_RESUMEN, type Resumen, type Seccion } from "./resumen";

const MARGEN = 50;
const PIE = 25;
const TINTA = "#14302c";
const SUAVE = "#4c6460";
const LINEA = "#c9d6d3";
const NORMAL = "Helvetica";
const NEGRITA = "Helvetica-Bold";

/**
 * Las letras de fábrica del PDF cubren el español, no los emojis ni otros alfabetos.
 * Lo que no se puede escribir se reemplaza: una letra con acento raro queda sin él.
 */
export function soloImprimible(texto: string): string {
  const cabe = (c: string) => /[\n\x20-\x7e\xa0-\xff–—‘’“”•…€]/.test(c);
  return [...texto.normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\t\u202f\u2009]/g, " ")]
    .map((c) => (cabe(c) ? c : [...c.normalize("NFD")].filter(cabe).join("")))
    .join("");
}

/** El resumen en hojas A4, listo para imprimir o enviar. */
export function crearPdf(resumen: Resumen): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: MARGEN, left: MARGEN, right: MARGEN, bottom: MARGEN + PIE },
    bufferPages: true,
    lang: "es-PE",
    info: { Title: soloImprimible(`Resumen de ${resumen.nombre}`), Author: "Manada" },
  });
  const listo = new Promise<Buffer>((resolver, rechazar) => {
    const partes: Buffer[] = [];
    doc.on("data", (parte: Buffer) => partes.push(parte));
    doc.on("end", () => resolver(Buffer.concat(partes)));
    doc.on("error", rechazar);
  });

  const ancho = doc.page.width - MARGEN * 2;
  const escribir = (texto: string, letra: string, tamano: number, color: string) =>
    doc.font(letra).fontSize(tamano).fillColor(color).text(soloImprimible(texto), { width: ancho });
  /** Evita que un título quede solo al final de la hoja. */
  const reservar = (alto: number) => {
    if (doc.y + alto > doc.page.height - doc.page.margins.bottom) doc.addPage();
  };

  escribir(`Resumen para el veterinario. ${resumen.fecha}`, NORMAL, 10, SUAVE);
  doc.moveDown(0.4);
  escribir(resumen.nombre, NEGRITA, 24, TINTA);
  for (const dato of resumen.datos) escribir(dato, NORMAL, 11, TINTA);

  const seccion = ({ titulo, filas, vacio, aviso }: Seccion) => {
    reservar(75);
    doc.moveDown(0.6);
    doc.moveTo(MARGEN, doc.y).lineTo(MARGEN + ancho, doc.y).lineWidth(0.75).stroke(LINEA);
    doc.moveDown(0.5);
    escribir(titulo, NEGRITA, 13, TINTA);
    doc.moveDown(0.25);
    if (!filas.length) escribir(vacio, NORMAL, 11, SUAVE);
    for (const fila of filas) {
      reservar(40);
      escribir(fila.titulo, NEGRITA, 11, TINTA);
      if (fila.detalle) escribir(fila.detalle, NORMAL, 10, SUAVE);
      if (fila.nota) escribir(fila.nota, NORMAL, 10.5, TINTA);
      doc.moveDown(0.45);
    }
    if (aviso) escribir(aviso, NORMAL, 10, SUAVE);
  };
  resumen.secciones.forEach(seccion);

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    // El pie va dentro del margen: sin esto, pdfkit abriría otra hoja.
    doc.page.margins.bottom = 0;
    doc
      .font(NORMAL)
      .fontSize(9)
      .fillColor(SUAVE)
      .text(
        soloImprimible(`${PIE_RESUMEN} Página ${i + 1} de ${count}.`),
        MARGEN,
        doc.page.height - MARGEN - 10,
        { width: ancho },
      );
  }
  doc.end();
  return listo;
}

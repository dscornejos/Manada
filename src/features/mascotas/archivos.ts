// Se descarga recién al subir una foto: pesa casi la mitad que toda la app.
const conectar = async () => (await import("@/lib/supabase/client")).createClient();

/*
 * Los archivos van del navegador a Supabase: una server action no admite más
 * de 1 MB. El bucket aplica los permisos de la mascota.
 */
const LADO_MAXIMO = 1600;
/** La foto de perfil se ve siempre chica: así pesa unas diez veces menos. */
export const LADO_PERFIL = 512;
const BYTES_MAXIMOS = 10 * 1024 * 1024;

export class ArchivoNoValido extends Error {}

/** Achica la foto y, al redibujarla, le quita la ubicación y otros datos. */
async function achicar(archivo: File, lado: number): Promise<Blob> {
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  } catch {
    throw new ArchivoNoValido("No pudimos leer esa imagen. Prueba con una JPG, PNG o WebP.");
  }
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const contexto = lienzo.getContext("2d")!;
  contexto.fillStyle = "#fff";
  contexto.fillRect(0, 0, lienzo.width, lienzo.height);
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return new Promise((resolver, rechazar) =>
    lienzo.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new ArchivoNoValido("No pudimos preparar la foto."))),
      "image/jpeg",
      0.85,
    ),
  );
}

/** Devuelve la ruta guardada. */
export async function subirArchivo(
  petId: string,
  archivo: File,
  lado = LADO_MAXIMO,
): Promise<string> {
  const supabase = await conectar();
  if (!supabase) throw new Error("Falta configurar el servicio");

  const esPdf = archivo.type === "application/pdf";
  const contenido = esPdf ? archivo : await achicar(archivo, lado);
  if (contenido.size > BYTES_MAXIMOS) {
    throw new ArchivoNoValido("El archivo pesa más de 10 MB. Elige uno más liviano.");
  }

  const ruta = `${petId}/${crypto.randomUUID()}.${esPdf ? "pdf" : "jpg"}`;
  const { error } = await supabase.storage
    .from("pets")
    .upload(ruta, contenido, { contentType: esPdf ? "application/pdf" : "image/jpeg" });
  if (error) throw new Error(error.message);
  return ruta;
}

export async function quitarSubido(ruta: string) {
  await (await conectar())?.storage.from("pets").remove([ruta]);
}

export function archivoElegido(formData: FormData, nombre: string): File | null {
  const valor = formData.get(nombre);
  // El archivo no viaja en la server action.
  formData.delete(nombre);
  return valor instanceof File && valor.size > 0 ? valor : null;
}

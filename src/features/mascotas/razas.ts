/** Se ofrece aunque todavía no se haya escrito nada. */
export const MESTIZO = "Mestizo";

/** El nombre de una raza y las otras formas en que la gente la busca. */
type Raza = [nombre: string, ...otros: string[]];

const RAZAS_DE_PERRO: Raza[] = [
  [MESTIZO, "chusco", "criollo", "cruce", "mezcla", "sin raza", "callejero", "quiltro"],
  ["Affenpinscher"],
  ["Airedale terrier"],
  ["Akita americano"],
  ["Akita inu"],
  ["Alaskan malamute"],
  ["American bully"],
  ["American staffordshire terrier", "amstaff"],
  ["Basenji"],
  ["Basset hound"],
  ["Beagle"],
  ["Bearded collie"],
  ["Bichón frisé"],
  ["Bichón habanero", "havanese"],
  ["Bichón maltés", "maltese"],
  ["Bloodhound", "sabueso"],
  ["Bobtail", "antiguo pastor inglés"],
  ["Border collie"],
  ["Border terrier"],
  ["Borzoi", "galgo ruso"],
  ["Boston terrier"],
  ["Bóxer"],
  ["Boyero de Berna", "bernés", "bernese"],
  ["Boyero de Flandes"],
  ["Braco alemán", "pointer alemán"],
  ["Braco de Weimar", "weimaraner"],
  ["Bull terrier"],
  ["Bulldog americano"],
  ["Bulldog francés", "frenchie"],
  ["Bulldog inglés"],
  ["Bullmastiff"],
  ["Cairn terrier"],
  ["Cane corso"],
  ["Caniche", "poodle"],
  ["Cavalier king charles spaniel"],
  ["Chihuahua"],
  ["Chow chow"],
  ["Cocker spaniel americano"],
  ["Cocker spaniel inglés"],
  ["Collie", "lassie"],
  ["Coton de Tulear"],
  ["Crestado chino", "chinese crested"],
  ["Dálmata"],
  ["Dóberman", "pinscher"],
  ["Dogo argentino"],
  ["Dogo de Burdeos"],
  ["Fila brasileño"],
  ["Fox terrier"],
  ["Foxhound"],
  ["Galgo español"],
  ["Galgo inglés", "greyhound"],
  ["Golden retriever"],
  ["Gran danés", "great dane"],
  ["Gran pirineo", "montaña de los Pirineos"],
  ["Grifón de Bruselas"],
  ["Husky siberiano"],
  ["Jack russell terrier"],
  ["Keeshond"],
  ["Komondor"],
  ["Labradoodle"],
  ["Labrador retriever"],
  ["Lebrel afgano", "galgo afgano"],
  ["Lebrel irlandés", "wolfhound"],
  ["Leonberger"],
  ["Lhasa apso"],
  ["Lobo checoslovaco"],
  ["Mastín español"],
  ["Mastín inglés"],
  ["Mastín napolitano"],
  ["Mastín tibetano"],
  ["Papillón"],
  ["Pastor alemán", "ovejero alemán", "german shepherd"],
  ["Pastor australiano", "aussie"],
  ["Pastor belga malinois"],
  ["Pastor blanco suizo"],
  ["Pastor de Shetland", "sheltie"],
  ["Pastor del Cáucaso"],
  ["Pastor ganadero australiano", "blue heeler"],
  ["Pekinés"],
  ["Perro de agua español"],
  ["Perro de agua portugués"],
  ["Perro sin pelo del Perú", "viringo", "peruano", "calato"],
  ["Pinscher miniatura"],
  ["Pit bull terrier americano", "pitbull"],
  ["Podenco"],
  ["Pointer inglés"],
  ["Pomerania", "spitz", "lulú"],
  ["Presa canario"],
  ["Pug", "carlino"],
  ["Rhodesian ridgeback"],
  ["Rottweiler"],
  ["Salchicha", "dachshund", "teckel"],
  ["Samoyedo"],
  ["San Bernardo"],
  ["Schnauzer gigante"],
  ["Schnauzer mediano"],
  ["Schnauzer miniatura"],
  ["Setter gordon"],
  ["Setter inglés"],
  ["Setter irlandés"],
  ["Shar pei"],
  ["Shiba inu"],
  ["Shih tzu"],
  ["Springer spaniel inglés"],
  ["Staffordshire bull terrier"],
  ["Terranova", "newfoundland"],
  ["Terrier escocés", "scottish"],
  ["Vizsla", "braco húngaro"],
  ["Welsh corgi cardigan"],
  ["Welsh corgi pembroke"],
  ["West highland white terrier", "westie"],
  ["Whippet"],
  ["Xoloitzcuintle", "mexicano sin pelo"],
  ["Yorkshire terrier", "yorkie"],
];

/** Solo las más comunes; las demás se escriben a mano. */
const RAZAS_DE_GATO: Raza[] = [
  [MESTIZO, "chusco", "criollo", "cruce", "sin raza", "callejero", "techero", "común", "doméstico"],
  ["Abisinio"],
  ["Angora turco"],
  ["Azul ruso", "ruso azul"],
  ["Bengalí", "bengala"],
  ["Bosque de Noruega"],
  ["Británico de pelo corto", "british shorthair"],
  ["Esfinge", "sphynx", "gato sin pelo"],
  ["Exótico de pelo corto"],
  ["Himalayo"],
  ["Maine coon"],
  ["Persa"],
  ["Ragdoll"],
  ["Scottish fold", "escocés"],
  ["Siamés"],
];

const MAXIMO = 6;

/** Sin tildes ni mayúsculas, para que "doberman" encuentre "Dóberman". */
const simple = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, " ");

const indice = (razas: Raza[]) =>
  razas.map(([nombre, ...otros]) => ({ nombre, clave: simple(nombre), otros: otros.map(simple) }));

/** Las especies que tienen sugerencias. */
const INDICES = { dog: indice(RAZAS_DE_PERRO), cat: indice(RAZAS_DE_GATO) };
export type EspecieConRazas = keyof typeof INDICES;

export function tieneRazas(especie: string): especie is EspecieConRazas {
  return Object.hasOwn(INDICES, especie);
}

/** Primero las que empiezan así; luego las que tienen una palabra que empieza así. */
export function buscarRazas(texto: string, especie: EspecieConRazas): string[] {
  const buscado = simple(texto);
  if (!buscado) return [MESTIZO];
  const empieza = (clave: string) => clave.startsWith(buscado);
  const enPalabra = (clave: string) => clave.includes(` ${buscado}`);
  const orden = (r: (typeof INDICES)["dog"][number]) =>
    empieza(r.clave) ? 0 : r.otros.some(empieza) ? 1 : [r.clave, ...r.otros].some(enPalabra) ? 2 : 3;
  return INDICES[especie]
    .map((r) => ({ nombre: r.nombre, orden: orden(r) }))
    .filter((r) => r.orden < 3)
    .sort((a, b) => a.orden - b.orden)
    .slice(0, MAXIMO)
    .map((r) => r.nombre);
}

export function conMayuscula(texto: string) {
  return texto.charAt(0).toLocaleUpperCase("es-PE") + texto.slice(1);
}

/** Escribe la raza como en la lista; si no está, solo pone la mayúscula inicial. */
export function ordenarRaza(texto: string) {
  const limpio = texto.trim();
  const clave = simple(limpio);
  return [...INDICES.dog, ...INDICES.cat].find((r) => r.clave === clave)?.nombre ?? conMayuscula(limpio);
}

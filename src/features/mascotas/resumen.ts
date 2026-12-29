import { agrupar } from "@/features/cuidados/mes";
import { describirRegla, type Regla } from "@/features/cuidados/textos";
import {
  claveSintoma,
  DIAS_RESUMEN,
  nombreSintoma,
  veces,
  type Sintoma,
} from "@/features/sintomas/modelo";
import { formatFecha, hoyEn, sumarDias } from "@/lib/fechas";
import { cuandoToca, type DatosCarne, TIPOS_CARNE } from "./carne";
import { cambio, edad, formatKg } from "./formato";
import { ESPECIES, SEXOS, type Mascota, type Peso, type RegistroSalud } from "./modelo";

/** Lo terminado hace poco también le sirve al veterinario: por ejemplo, un antibiótico. */
const DIAS_RECIENTES = 180;
export const MAX_CONSULTAS = 5;
export const MAX_PESOS = 6;
const MAX_FECHAS = 10;

export type Medicina = Regla & {
  title: string;
  note: string | null;
  starts_on: string;
  ends_on: string | null;
  active: boolean;
  /** Instante en que se marcó la última dosis. */
  ultimaDosis: string | null;
};

export type Fila = { titulo: string; detalle?: string; nota?: string | null };
export type Seccion = {
  titulo: string;
  filas: Fila[];
  /** Lo que se lee cuando no hay filas: "sin anotar" no es lo mismo que "no tiene". */
  vacio: string;
  /** Avisa que hay más de lo que se muestra. */
  aviso?: string;
};
export type Resumen = {
  nombre: string;
  datos: string[];
  fecha: string;
  secciones: Seccion[];
  vacio: boolean;
};

export const PIE_RESUMEN =
  "Lo anotó su familia en Manada. No reemplaza la historia clínica de su veterinario.";

type Entrada = {
  mascota: Pick<
    Mascota,
    "name" | "species" | "breed" | "sex" | "neutered" | "birth_date" | "birth_date_approximate"
  >;
  registros: Pick<RegistroSalud, "kind" | "title" | "occurred_on" | "note">[];
  /** Del más reciente al más antiguo. */
  pesos: Pick<Peso, "weighed_on" | "kg">[];
  medicinas: Medicina[];
  /** Del más reciente al más antiguo. */
  sintomas: Pick<Sintoma, "kind" | "title" | "occurred_on" | "note">[];
  desparasitaciones: DatosCarne["dewormings"];
  hoy: string;
};

/** La página y el PDF se pintan desde aquí: lo que agregues sale en los dos. */
export function armarResumen(entrada: Entrada): Resumen {
  const { mascota, registros, pesos, hoy } = entrada;
  const { ahora, recientes } = separarMedicinas(entrada.medicinas, hoy);
  const deTipo = (tipo: RegistroSalud["kind"]) =>
    registros
      .filter((r) => r.kind === tipo)
      .map((r) => ({
        titulo: r.title,
        detalle: r.occurred_on ? formatFecha(r.occurred_on) : undefined,
        nota: r.note,
      }));
  const conFecha = (filas: Fila[]) =>
    filas.map((f) => ({ ...f, detalle: f.detalle ?? "Sin fecha anotada" }));
  const consultas = conFecha(deTipo("visit"));

  const secciones: Seccion[] = [
    { titulo: "Alergias", filas: deTipo("allergy"), vacio: "No hay alergias anotadas." },
    {
      titulo: `Síntomas de los últimos ${DIAS_RESUMEN} días`,
      filas: filasDeSintomas(entrada.sintomas, hoy),
      vacio: "No hay síntomas anotados en estos días.",
    },
    {
      titulo: "Medicinas que toma",
      filas: ahora.map((m) => filaMedicina(m, hoy)),
      vacio: "No hay medicinas anotadas para estos días.",
    },
    ...(recientes.length
      ? [
          {
            titulo: "Medicinas de los últimos 6 meses",
            filas: recientes.map((m) => filaMedicina(m, hoy)),
            vacio: "",
          },
        ]
      : []),
    { titulo: "Antecedentes", filas: deTipo("condition"), vacio: "No hay antecedentes anotados." },
    { titulo: "Vacunas", filas: conFecha(deTipo("vaccine")), vacio: "No hay vacunas anotadas." },
    {
      titulo: "Última desparasitación",
      filas: entrada.desparasitaciones.map((d) => ({
        titulo: d.title,
        detalle: `${TIPOS_CARNE[d.kind]}. Marcada el ${formatFecha(d.date)}`,
      })),
      vacio: "No hay desparasitaciones marcadas.",
    },
    {
      titulo: "Peso",
      filas: pesos.slice(0, MAX_PESOS).map((p, i) => ({
        titulo: formatKg(p.kg),
        detalle: [formatFecha(p.weighed_on), pesos[i + 1] && cambio(p.kg, pesos[i + 1].kg)]
          .filter(Boolean)
          .join(". "),
      })),
      vacio: "No hay pesajes anotados.",
      aviso: recorte(pesos.length, MAX_PESOS),
    },
    {
      titulo: "Últimas consultas",
      filas: consultas.slice(0, MAX_CONSULTAS),
      vacio: "No hay consultas anotadas.",
      aviso: recorte(consultas.length, MAX_CONSULTAS),
    },
  ];

  return {
    nombre: mascota.name,
    datos: describirMascota(mascota, hoy),
    fecha: formatFecha(hoy),
    secciones,
    vacio: secciones.every((s) => s.filas.length === 0),
  };
}

const recorte = (total: number, maximo: number) =>
  total > maximo ? `Se muestran los datos más recientes: ${maximo} de ${total}.` : undefined;

function describirMascota(m: Entrada["mascota"], hoy: string): string[] {
  const especie = [ESPECIES[m.species], m.breed, m.sex !== "unknown" && SEXOS[m.sex]];
  const esterilizacion =
    m.neutered === null ? "sin anotar" : m.neutered ? "sí" : "no";
  return [
    especie.filter(Boolean).join(", "),
    m.birth_date
      ? `${edad(m.birth_date, hoy)}. ${m.birth_date_approximate ? "Nació cerca del" : "Nació el"} ${formatFecha(m.birth_date)}`
      : "Edad sin anotar",
    `Esterilización: ${esterilizacion}`,
  ];
}

/** Una fila por síntoma, con sus fechas: así se ve si se repite. Lo más repetido, primero. */
function filasDeSintomas(sintomas: Entrada["sintomas"], hoy: string): Fila[] {
  const desde = sumarDias(hoy, 1 - DIAS_RESUMEN);
  const corta = (dia: string) => formatFecha(dia, { day: "numeric", month: "long" });
  const grupos = agrupar(
    sintomas.filter((s) => s.occurred_on >= desde && s.occurred_on <= hoy),
    claveSintoma,
  );
  return [...grupos.values()]
    .sort((a, b) => b.length - a.length)
    .map((suyos) => {
      const fechas = suyos.slice(0, MAX_FECHAS).map((s) => corta(s.occurred_on));
      const faltan = suyos.length - fechas.length;
      return {
        titulo: `${nombreSintoma(suyos[0])}: ${veces(suyos.length)}`,
        detalle: `${fechas.join(", ")}${faltan > 0 ? ` y ${veces(faltan)} más` : ""}`,
        nota:
          suyos
            .slice(0, MAX_FECHAS)
            .filter((s) => s.note)
            .map((s) => `${corta(s.occurred_on)}: ${s.note}`)
            .join("\n") || null,
      };
    });
}

const diaDeDosis = (m: Medicina) => m.ultimaDosis && hoyEn("America/Lima", new Date(m.ultimaDosis));

/** Un plan activo sigue vigente aunque nadie marque las dosis. */
export function separarMedicinas(medicinas: Medicina[], hoy: string) {
  const vigente = (m: Medicina) =>
    m.active &&
    (m.repeat_every === null ? m.starts_on >= hoy : m.ends_on === null || m.ends_on >= hoy);
  const desde = sumarDias(hoy, -DIAS_RECIENTES);

  /** Último día en que consta que la tomó o debía tomarla. */
  const fin = (m: Medicina) => {
    const previsto = m.ends_on ?? (m.repeat_every === null ? m.starts_on : null);
    // Terminada antes de tiempo: el fin previsto no dice nada.
    return diaDeDosis(m) ?? (previsto && previsto <= hoy ? previsto : null);
  };
  return {
    ahora: medicinas.filter(vigente),
    recientes: medicinas
      .filter((m) => !vigente(m) && (fin(m) ?? "") >= desde)
      .sort((a, b) => fin(b)!.localeCompare(fin(a)!)),
  };
}

function filaMedicina(m: Medicina, hoy: string): Fila {
  const dosis = diaDeDosis(m);
  const partes =
    m.repeat_every === null
      ? ["Una sola vez", cuandoToca(m.starts_on, hoy)]
      : [
          describirRegla(m),
          `${m.starts_on > hoy ? "Empieza" : "Desde"} el ${formatFecha(m.starts_on)}`,
          m.ends_on && `Hasta el ${formatFecha(m.ends_on)}`,
        ];
  // "8:00 a. m." ya termina en punto.
  const regla = partes
    .filter((p): p is string => Boolean(p))
    .map((p) => (p.endsWith(".") ? p : `${p}.`))
    .join(" ");
  return {
    titulo: m.title,
    detalle: `${regla} ${dosis ? `Última dosis marcada: ${formatFecha(dosis)}.` : "Sin dosis marcadas."}`,
    nota: m.note,
  };
}

import { formatFecha } from "@/lib/fechas";
import { cambio } from "./formato";
import type { Peso } from "./modelo";

/** Posiciones en porcentaje: `x` desde la izquierda, `y` desde arriba. */
export type Punto = { fecha: string; kg: number; x: number; y: number };

const dia = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`) / 86_400_000;

/** El paso redondo (1, 2 o 5 por una potencia de 10) más chico que llega a `minimo`. */
function pasoRedondo(minimo: number) {
  for (let base = 1; ; base *= 10) {
    for (const n of [1, 2, 5]) if (n * base >= minimo) return n * base;
  }
}

/**
 * Prepara el gráfico a partir de los pesajes, del más reciente al más antiguo.
 * Devuelve `null` si no hay dos días distintos: con uno solo no hay cambio que mostrar.
 */
export function armarGrafico(pesos: Pick<Peso, "weighed_on" | "kg">[]) {
  // Un punto por día: el primero que aparece es el último que se anotó.
  const dias = pesos
    .filter((p, i) => i === 0 || p.weighed_on !== pesos[i - 1].weighed_on)
    .reverse();
  if (dias.length < 2) return null;

  // En centésimas de kilo, para no arrastrar decimales.
  const valores = dias.map((p) => Math.round(p.kg * 100));
  const [menor, mayor] = [Math.min(...valores), Math.max(...valores)];
  // La escala abarca al menos la décima parte del peso: 100 gramos no parecen un salto.
  const falta = Math.max(0, mayor / 10 - (mayor - menor)) / 2;
  const paso = pasoRedondo((mayor - menor + falta * 2) / 3);
  const abajo = Math.max(0, Math.floor((menor - falta) / paso) * paso);
  const arriba = Math.ceil((mayor + falta) / paso) * paso;
  const y = (centesimas: number) => ((arriba - centesimas) / (arriba - abajo)) * 100;

  const inicio = dia(dias[0].weighed_on);
  const duracion = dia(dias.at(-1)!.weighed_on) - inicio;

  return {
    puntos: dias.map(
      (p, i): Punto => ({
        fecha: p.weighed_on,
        kg: p.kg,
        x: ((dia(p.weighed_on) - inicio) / duracion) * 100,
        y: y(valores[i]),
      }),
    ),
    marcas: Array.from({ length: Math.round((arriba - abajo) / paso) + 1 }, (_, i) => ({
      kg: (abajo + i * paso) / 100,
      y: y(abajo + i * paso),
    })),
    tendencia: `${cambio(dias.at(-1)!.kg, dias[0].kg)} desde el ${formatFecha(dias[0].weighed_on)}`,
  };
}

export type Grafico = NonNullable<ReturnType<typeof armarGrafico>>;

export function masCercano(puntos: Pick<Punto, "x">[], x: number) {
  let mejor = 0;
  puntos.forEach((p, i) => {
    if (Math.abs(p.x - x) < Math.abs(puntos[mejor].x - x)) mejor = i;
  });
  return mejor;
}

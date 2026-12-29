import { FilaEnlace, List } from "@/components/Card";
import { EXMIEMBRO, mayuscula } from "@/features/cuidados/textos";
import { sumarDias } from "@/lib/fechas";
import { claveSintoma, conMascota, DIAS_RESUMEN, momento, veces, type Sintoma } from "./modelo";

/** Cuántos días se queda un síntoma en Hoy, contando el día en que pasó. */
const DIAS_EN_HOY = 3;

/** En Hoy: lo que pasó en estos días, para que se entere toda la familia. */
export function SintomasRecientes({
  sintomas,
  ctx,
}: {
  /** Los últimos 30 días, lo más reciente primero. */
  sintomas: Sintoma[];
  ctx: {
    hoy: string;
    nombres: ReadonlyMap<string, string>;
    mascotas: { id: string; nombre: string }[];
  };
}) {
  const desde = sumarDias(ctx.hoy, 1 - DIAS_EN_HOY);
  // Una fila por mascota y síntoma, con la última vez.
  const grupos = new Map<string, Sintoma[]>();
  for (const s of sintomas) {
    const clave = `${s.pet_id} ${claveSintoma(s)}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), s]);
  }
  const recientes = [...grupos].filter(([, [ultimo]]) => ultimo.occurred_on >= desde);
  if (recientes.length === 0) return null;

  return (
    <section aria-labelledby="sintomas-recientes">
      <h2 id="sintomas-recientes" className="mb-2 px-4 text-base">
        Síntomas recientes
      </h2>
      <List>
        {recientes.map(([clave, suyos]) => {
          const [ultimo] = suyos;
          const mascota = ctx.mascotas.find((m) => m.id === ultimo.pet_id)?.nombre ?? "";
          const autor = (ultimo.created_by && ctx.nombres.get(ultimo.created_by)) || EXMIEMBRO;
          return (
            <FilaEnlace
              key={clave}
              href={`/mascotas/${ultimo.pet_id}/sintomas`}
              title={conMascota(mascota, ultimo)}
              detail={[
                mayuscula(momento(ultimo, ctx.hoy)),
                `Lo anotó ${autor}`,
                suyos.length > 1 && `${veces(suyos.length)} en ${DIAS_RESUMEN} días`,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          );
        })}
      </List>
    </section>
  );
}

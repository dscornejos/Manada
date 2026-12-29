import type { ReactNode } from "react";
import { List, ListRow } from "@/components/Card";
import { CollarPuesto } from "@/components/Collar";
import { formatFecha } from "@/lib/fechas";
import { cuandoToca, estaVacio, TIPOS_CARNE, type DatosCarne } from "./carne";
import { edad } from "./formato";
import { ESPECIES, SEXOS } from "./modelo";

function Seccion({
  titulo,
  as: Titulo,
  children,
}: {
  titulo: string;
  as: "h2" | "h4";
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <Titulo className="font-heading text-lg font-semibold">{titulo}</Titulo>
      <List>{children}</List>
    </section>
  );
}

/** El carné tal como lo ve quien abre el link. No agregues aquí nada que no venga en `carne`. */
export function Carne({
  carne,
  fotoUrl,
  hoy,
  as: Titulo,
}: {
  carne: DatosCarne;
  fotoUrl?: string | null;
  hoy: string;
  as: "h1" | "h3";
}) {
  const seccion = Titulo === "h1" ? "h2" : "h4";
  const datos = [
    ESPECIES[carne.species],
    carne.breed,
    carne.sex !== "unknown" && SEXOS[carne.sex],
    carne.birth_date &&
      `${edad(carne.birth_date, hoy)}${carne.birth_date_approximate ? " (aprox.)" : ""}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="overflow-clip rounded-t-list">
          <CollarPuesto nombre={carne.name} color={carne.collar_color} fotoUrl={fotoUrl} />
        </div>
        <div className="mt-3 text-center">
          <Titulo className="text-3xl break-words">{carne.name}</Titulo>
          <p className="break-words text-muted">{datos.join(", ")}</p>
          {carne.birth_date && (
            <p className="text-sm text-muted">
              {carne.birth_date_approximate ? "Nació cerca del" : "Nació el"}{" "}
              {formatFecha(carne.birth_date)}
            </p>
          )}
        </div>
      </div>

      {estaVacio(carne) && (
        <p className="rounded-list bg-surface p-4 text-center text-muted">
          Todavía no hay vacunas ni desparasitaciones anotadas.
        </p>
      )}
      {carne.vaccines.length > 0 && (
        <Seccion as={seccion} titulo="Vacunas puestas">
          {carne.vaccines.map((v) => (
            <ListRow
              key={`${v.title}-${v.date}`}
              title={<span className="break-words">{v.title}</span>}
              detail={v.date ? formatFecha(v.date) : "Sin fecha anotada"}
            />
          ))}
        </Seccion>
      )}
      {carne.dewormings.length > 0 && (
        <Seccion as={seccion} titulo="Última desparasitación">
          {carne.dewormings.map((d) => (
            <ListRow
              key={`${d.kind}-${d.title}`}
              title={<span className="break-words">{d.title}</span>}
              detail={`${TIPOS_CARNE[d.kind]}. Marcada el ${formatFecha(d.date)}`}
            />
          ))}
        </Seccion>
      )}
      {carne.upcoming.length > 0 && (
        <Seccion as={seccion} titulo="Lo que sigue">
          {carne.upcoming.map((u, i) => (
            <ListRow
              key={i}
              title={<span className="break-words">{u.title}</span>}
              detail={`${TIPOS_CARNE[u.kind]}. ${cuandoToca(u.date, hoy)}`}
            />
          ))}
        </Seccion>
      )}

      <p className="text-sm text-muted">
        Lo anotó su familia en Manada. No reemplaza el carné firmado por su veterinario.
      </p>
    </div>
  );
}

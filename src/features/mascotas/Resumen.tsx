import { Card, List } from "@/components/Card";
import { PIE_RESUMEN, type Resumen as Datos } from "./resumen";

/** El mismo contenido del PDF, para mostrarlo en la consulta. */
export function Resumen({ resumen }: { resumen: Datos }) {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <h2 className="text-2xl break-words">{resumen.nombre}</h2>
        {resumen.datos.map((dato) => (
          <p key={dato} className="break-words">
            {dato}
          </p>
        ))}
        <p className="mt-2 text-sm text-muted">Al {resumen.fecha}</p>
      </Card>
      {resumen.secciones.map(({ titulo, filas, vacio, aviso }) => (
        <section key={titulo} aria-label={titulo} className="flex flex-col gap-2">
          <h3>{titulo}</h3>
          {filas.length === 0 ? (
            <p className="text-muted">{vacio}</p>
          ) : (
            <List>
              {filas.map((fila, i) => (
                <li key={i} className="px-4 py-3 break-words">
                  <p className="font-semibold">{fila.titulo}</p>
                  {fila.detalle && <p className="text-sm text-muted">{fila.detalle}</p>}
                  {fila.nota && <p className="whitespace-pre-line">{fila.nota}</p>}
                </li>
              ))}
            </List>
          )}
          {aviso && <p className="text-sm text-muted">{aviso}</p>}
        </section>
      ))}
      <p className="text-sm text-muted">{PIE_RESUMEN}</p>
    </div>
  );
}

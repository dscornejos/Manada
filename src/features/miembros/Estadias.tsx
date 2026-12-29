import { Card, FilaEnlace, List } from "@/components/Card";
import { leerEstadias, leerIndicaciones, type Estadia } from "./estadias";
import { diaCorto, momentoDe } from "./roles";
import { Salir } from "./Salir";

const INDICACIONES = "indicaciones";

/** Fuera de sus fechas no puede abrir la mascota: desde aquí también puede salirse. */
function FilaSinAcceso({
  estadia,
  titulo,
  detalle,
  terminado,
}: {
  estadia: Estadia;
  titulo: string;
  detalle: string;
  terminado?: boolean;
}) {
  return (
    <li className="flex flex-col items-start gap-3 px-4 py-3">
      <div>
        <p className="font-semibold break-words">{titulo}</p>
        <p className="text-sm text-muted">{detalle}</p>
      </div>
      <Salir petId={estadia.petId} mascota={estadia.mascota} terminado={terminado} />
    </li>
  );
}

function Fila({ estadia }: { estadia: Estadia }) {
  const { petId, mascota, desde, hasta, hoy } = estadia;
  switch (momentoDe(estadia, hoy)) {
    case "antes":
      return (
        <FilaSinAcceso
          estadia={estadia}
          titulo={`Podrás ver a ${mascota} desde el ${diaCorto(desde)}`}
          detalle={`Desde ese día y hasta el ${diaCorto(hasta)}, sus cuidados aparecerán aquí.`}
        />
      );
    case "despues":
      return (
        <FilaSinAcceso
          terminado
          estadia={estadia}
          titulo={`Tu acceso a ${mascota} terminó el ${diaCorto(hasta)}`}
          detalle="Si vas a volver, pide un link nuevo a su dueño."
        />
      );
    default:
      return (
        <FilaEnlace
          href={`/mascotas/${petId}#${INDICACIONES}`}
          title={`Tu acceso a ${mascota} termina el ${diaCorto(hasta)}`}
          detail="Ver su perfil y las indicaciones de la casa"
        />
      );
  }
}

/** Avisa a quien entra por unos días qué mascotas ve, desde cuándo y hasta cuándo. */
export async function Estadias() {
  const estadias = await leerEstadias();
  if (!estadias.length) return null;
  return (
    <List aria-label="Tus accesos por unos días" className="mb-4">
      {estadias.map((e) => (
        <Fila key={e.petId} estadia={e} />
      ))}
    </List>
  );
}

/** En el perfil de la mascota, solo para la persona invitada por unos días. */
export async function IndicacionesDeLaCasa({ petId }: { petId: string }) {
  const [estadias, indicaciones] = await Promise.all([leerEstadias(), leerIndicaciones(petId)]);
  const estadia = estadias.find((e) => e.petId === petId);
  if (!estadia) return null;
  return (
    <Card id={INDICACIONES} className="flex scroll-mt-4 flex-col gap-1">
      <h2>Indicaciones de la casa</h2>
      <p className="break-words whitespace-pre-line">
        {indicaciones ?? "No te dejaron indicaciones. Si algo no está claro, pregúntale a su dueño."}
      </p>
      <p className="mt-1 text-sm text-muted">Tu acceso termina el {diaCorto(estadia.hasta)}.</p>
    </Card>
  );
}

import { encode } from "uqr";

/** QR en un solo trazo, con el margen blanco que piden los lectores. */
export function CodigoQr({ texto, titulo }: { texto: string; titulo: string }) {
  const { data, size } = encode(texto, { ecc: "M", border: 4 });
  const trazo = data
    .flatMap((fila, y) => fila.map((negro, x) => (negro ? `M${x} ${y}h1v1h-1z` : "")))
    .join("");
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={titulo}
      shapeRendering="crispEdges"
      className="w-full max-w-64 bg-surface text-ink"
    >
      <path d={trazo} fill="currentColor" />
    </svg>
  );
}

/** true si el enlace abre otra pantalla de la app. Llamar, escribir o bajar en la misma no cuenta. */
export function abreOtraPantalla(enlace: { href: string; target: string }, actual: string): boolean {
  const destino = new URL(enlace.href, actual);
  const aqui = new URL(actual);
  if (destino.origin !== aqui.origin || enlace.target === "_blank") return false;
  return destino.pathname !== aqui.pathname || destino.search !== aqui.search || !destino.hash;
}

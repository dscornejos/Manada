# Presentación

La portada (`/`), para quien abre Manada sin cuenta. Con sesión, el proxy lleva directo a `/hoy`.

- `Prueba.tsx`: un día de ejemplo donde se puede marcar un cuidado. No guarda ni envía nada.
- `Funciones.tsx`: lo demás que hace la app. Muestra solo lo que ya está publicado.
- `src/app/opengraph-image.png`: la imagen al compartir cualquier enlace, de 1200 x 630 y menos de
  300 KB para que WhatsApp la muestre. No lleva datos de nadie.
- Cuando el acceso esté abierto a todos, quita los avisos "en prueba" de la portada y de `/entrar`.

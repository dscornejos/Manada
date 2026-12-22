Recordatorios y notificaciones push, incluido el service worker.

## Lo que ya está

- `/ajustes/avisos`: instalar la app, activar avisos, quitar dispositivos y elegir la hora.
- `push_subscriptions` guarda un registro por navegador, con `register_push_subscription`.
- Cerrar sesión quita la suscripción de ese navegador.

## Para el envío de recordatorios

- `public/sw.js` espera un JSON `{ title, body, url, tag }`. `url` es una ruta de la app y
  `tag` evita que el mismo aviso aparezca dos veces.
- Firma con `VAPID_PRIVATE_KEY` y la misma pareja que `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- Si el servicio de push responde 404 o 410, borra la suscripción.
- El `endpoint` lo entrega el navegador, pero cualquier cuenta puede llamar a la función con otra
  dirección `https`. Antes de enviar, comprueba que sea de un servicio de push conocido.

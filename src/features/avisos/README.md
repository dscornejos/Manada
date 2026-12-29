Recordatorios y notificaciones push, incluido el service worker.

## Lo que ya está

- `/ajustes/avisos`: instalar la app, activar avisos, quitar dispositivos y elegir la hora.
- `push_subscriptions` guarda un registro por navegador, con `register_push_subscription`.
- Cerrar sesión quita la suscripción de ese navegador.
- Sin internet, `Conexion.tsx` avisa y deja a la vista lo que ya estaba abierto. Al abrir la app sin
  señal, `public/sw.js` muestra `public/sin-conexion.html`. No se guardan datos en el celular:
  quedarían a la vista al cerrar sesión o al perder el acceso a una mascota.

## Envío de recordatorios

Cada 15 minutos, la tarea `recordatorios` de Supabase llama a `POST /api/recordatorios`:

1. `claim_reminders` reserva los avisos que tocan. Así nadie recibe el mismo dos veces, aunque
   dos envíos corran juntos o la persona cambie su hora.
2. Si la persona tiene dispositivos, va una notificación a cada uno. Si no tiene, o si todos
   fallan, va un correo. Los correos de una persona se juntan en uno.
3. `finish_reminder` guarda el resultado en `reminder_deliveries`.

Reglas, en `private.due_reminders`:

- Recibe el responsable; sin responsable, dueños y cuidadores. Solo lectura, nunca.
- El mismo día manda la hora del cuidado. Si no tiene, o si es un aviso de días antes, la hora
  que eligió la persona, en su zona horaria.
- No avisa de lo hecho u omitido, de planes terminados ni de mascotas archivadas.
- Tampoco de horas que ya habían pasado al crear el cuidado, ni con más de 12 horas de retraso.

`public/sw.js` espera un JSON `{ title, body, url, tag, marcar }`. Solo se llama a servicios de push
conocidos (`push.ts`), porque cualquier cuenta puede registrar otra dirección `https`. Un
dispositivo que responde 404 o 410 se borra.

### Marcar desde el aviso

Con `marcar` (el id del cuidado), el aviso trae el botón "Ya lo hice", que llama a
`POST /api/cuidados/marcar` con la sesión de ese navegador y muestra cómo quedó, sin abrir la app.
Los avisos de días antes no lo llevan.

iPhone y Safari no muestran botones en los avisos web (WebKit no implementa `actions`; revisado en
diciembre de 2026). Ahí el aviso dice "Toca para marcarlo" y abre el cuidado con "Ya lo hice" como
primer botón. Abrir un enlace nunca marca nada: WhatsApp y los navegadores abren enlaces solos.

La tarea `cuidados-nocturna` corre a las 00:10 de Lima y crea los cuidados que siguen con
`private.refresh_care_events()`. No depende de la app ni de estas variables.

### Al publicar

1. En el servidor de la app, completa las variables de `.env.example`: `APP_URL`,
   `RECORDATORIOS_SECRETO`, `SUPABASE_SECRET_KEY`, la pareja VAPID y las `SMTP_*`. Sin VAPID
   solo van correos; sin SMTP, solo notificaciones. `NEXT_PUBLIC_VAPID_PUBLIC_KEY` se incrusta
   al compilar, y cambiar la pareja obliga a cada persona a activar los avisos otra vez.
2. Aplica las migraciones. Las dos tareas quedan creadas en Integrations > Cron.
3. En el SQL Editor de Supabase guarda la dirección y el mismo secreto de la app:

   ```sql
   select vault.create_secret('https://tu-dominio/api/recordatorios', 'recordatorios_url');
   select vault.create_secret('<RECORDATORIOS_SECRETO>', 'recordatorios_secreto');
   ```

Hasta el paso 3, `recordatorios` figura como fallida en el historial de Cron y no se envía nada.
Para pausar los avisos: `select cron.alter_job((select jobid from cron.job where jobname =
'recordatorios'), active := false);`. Para ver si la app respondió bien:
`select status_code, content, created from net._http_response order by created desc;`.

### En local

Con el Supabase local, los correos llegan a http://localhost:54324 usando `SMTP_HOST=127.0.0.1` y
`SMTP_PORT=54325`. Para enviar en el momento:

```bash
curl -X POST -H "Authorization: Bearer $RECORDATORIOS_SECRETO" http://localhost:3000/api/recordatorios
```

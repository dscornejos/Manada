Rutinas y cuidados: qué toca hoy, quién lo hizo y el calendario.

| Ruta | Qué muestra |
| --- | --- |
| `/hoy` | El calendario: el mes y, debajo, el día elegido (`?dia=`, hoy si falta) con cada mascota. Filtro `?persona=` |
| `/calendario` | Lleva a `/hoy` con los mismos filtros |
| `/cuidados` | Todos los planes por mascota |
| `/cuidados/nuevo?mascota=<id>&fecha=<día>&tipo=<tipo>` | Crear un plan. Todo es opcional; con `fecha`, al guardar vuelve a ese día |
| `/cuidados/[id]` | Un plan: regla, atrasos, próximas veces e historial |
| `/cuidados/[id]/toca` | Enlace fijo para el grupo de la familia: lleva a la vez que toca ahora |
| `/cuidados/calendario?cuidado=<id>` | Elegir cuidados y llevarlos al calendario del celular |
| `/cuidados/calendario/manada.ics?cuidado=<id>` | El archivo, con sesión. `&ver` lo muestra en vez de descargarlo (Safari en iPhone) |
| `/cuidados/evento/[id]` | Una sola vez, lista para marcarla. Aquí deben llevar los recordatorios |

`POST /api/cuidados/marcar` marca una vez desde el botón de una notificación (`public/sw.js`).

Los enlaces para el grupo (`Compartir.tsx`) no dan permisos: quien los abre necesita su cuenta y ser
dueño o cuidador para marcar.

"Mandar por WhatsApp" (`MandarPendientes.tsx`, texto en `pendientes.ts`) aparece en Hoy si falta algo.
Arma el mensaje con lo atrasado y lo de hoy, según el filtro de persona, y abre `wa.me` con el texto
escrito: la persona elige el chat y lo envía. No usa la API de WhatsApp. Con varias mascotas se elige
cuáles van, porque cada una puede ser de un grupo distinto.

Deshacer borra quién lo hizo: si fue otra persona, primero se pregunta (`ConfirmarDeshacer.tsx`).

Al mirar hoy, cada mascota muestra también lo atrasado y los próximos 7 días.

Con dos o más atrasados, "Marcar varios a la vez" (`MarcarVarios.tsx`) los marca como hechos o los
omite juntos, mascota por mascota. Nada viene elegido; lo de salud va aparte y se confirma antes de
darlo por hecho; las vacunas quedan fuera. "Deshacer" solo toca lo que cambió esa vez.

Al marcar una vacuna como hecha se ofrece guardarla en Salud y anotar su costo (`GuardarVacuna.tsx`).
El gasto queda unido a esa vez por `care_event_id`; si se deja para después, el botón sigue en
`/cuidados/evento/[id]`.

El archivo para el calendario (`ics.ts`) es una copia de ese momento: no se actualiza solo. No hay
enlace de suscripción porque tendría que abrirse sin sesión. Lo que se cuenta desde que se hace
(`repeat_from = 'completed'`) lleva solo su próxima fecha. En la app instalada en iPhone el archivo sale
por el menú de compartir: abrirlo como página deja la pantalla en blanco.

Hoy sigue la zona horaria del perfil. La base crea los eventos con la hora de Lima.

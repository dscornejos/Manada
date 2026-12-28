Rutinas y cuidados: qué toca hoy, quién lo hizo y el calendario.

| Ruta | Qué muestra |
| --- | --- |
| `/hoy` | El calendario: el mes y, debajo, el día elegido (`?dia=`, hoy si falta) con cada mascota. Filtro `?persona=` |
| `/calendario` | Lleva a `/hoy` con los mismos filtros |
| `/cuidados` | Todos los planes por mascota |
| `/cuidados/nuevo?mascota=<id>&fecha=<día>&tipo=<tipo>` | Crear un plan. Todo es opcional; con `fecha`, al guardar vuelve a ese día |
| `/cuidados/[id]` | Un plan: regla, atrasos, próximas veces e historial |
| `/cuidados/evento/[id]` | Una sola vez, lista para marcarla. Aquí deben llevar los recordatorios |

Al mirar hoy, cada mascota muestra también lo atrasado y los próximos 7 días.

Al marcar una vacuna como hecha se ofrece guardarla en Salud y anotar su costo (`GuardarVacuna.tsx`).
El gasto queda unido a esa vez por `care_event_id`; si se deja para después, el botón sigue en
`/cuidados/evento/[id]`.

Hoy sigue la zona horaria del perfil. La base crea los eventos con la hora de Lima.

Rutinas y cuidados: qué toca hoy, quién lo hizo y el calendario.

| Ruta | Qué muestra |
| --- | --- |
| `/hoy` | Lo atrasado, lo de hoy y los próximos 7 días de todas las mascotas |
| `/calendario` | El mes, con filtros `?mascota=` y `?persona=` |
| `/cuidados` | Todos los planes por mascota |
| `/cuidados/nuevo?mascota=<id>` | Crear un plan |
| `/cuidados/[id]` | Un plan: regla, atrasos, próximas veces e historial |
| `/cuidados/evento/[id]` | Una sola vez, lista para marcarla. Aquí deben llevar los recordatorios |

"Hoy" sigue la zona horaria del perfil. La base crea los eventos con la hora de Lima.

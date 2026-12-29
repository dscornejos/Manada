Bitácora de síntomas: qué le pasó a la mascota, cuándo, con nota y foto.

- `modelo.ts`: tipos, textos, validación y `resumirSintomas()`, que cuenta las repeticiones de los
  últimos 30 días. Solo cuenta: la app no diagnostica ni dice si algo es grave.
- `datos.ts`: lecturas. `leerSintomas(petId)` trae lo más reciente primero.
- `actions.ts`: cambios. La foto sube directo desde el navegador, como en `mascotas`.
- `SintomasRecientes.tsx`: lo de los últimos 3 días, en Hoy, dentro de la tarjeta de cada mascota.
- El resumen para el veterinario los incluye: ver `armarResumen()` en `mascotas/resumen.ts`.
- Permisos: tabla `symptoms`, iguales a los de `health_records`. No sale en el carné público.

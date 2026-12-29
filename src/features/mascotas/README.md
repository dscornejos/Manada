Perfil de cada mascota: datos, foto, color de collar, salud y peso.

- `modelo.ts`: tipos, validación y quién puede cambiar qué (la base decide; esto solo pinta).
- `razas.ts`: razas de perro y las más comunes de gato que sugiere el formulario, con sus otros nombres. Se puede escribir una que no esté.
- `rutina.ts`: lo de cada día que se ofrece al agregar una mascota (`/mascotas/[id]/rutina`).
- `datos.ts`: lecturas. `leerMascota(id)` devuelve la mascota y el rol de quien mira.
- `actions.ts`: cambios. Los archivos suben directo desde el navegador (`archivos.ts`)
  porque una server action no admite más de 1 MB.
- `graficoPeso.ts`, `GraficoPeso.tsx`: la línea de `/mascotas/[id]/peso`. Sale desde dos días con pesaje, con un
  punto por día (el último que se anotó). La lista de abajo tiene los mismos datos en texto.
- `carne.ts`, `carneDatos.ts`: el carné de vacunas. Un dueño crea el link en `/mascotas/[id]/carne` y
  cualquiera lo abre en `/carne/[token]`. Qué datos salen lo decide `private.pet_card()` en la base.
  Desactivar borra el código: el siguiente link es otro.
- `resumen.ts`, `resumenDatos.ts`, `resumenPdf.ts`: el resumen para el veterinario, en `/mascotas/[id]/resumen`.
  `armarResumen()` decide qué sale; la página y el PDF pintan lo mismo. Solo lo abre la familia: no tiene link público.
- `primerosPasos.ts`, `primerosPasosDatos.ts`, `accionesGuia.ts`: la guía de primeros pasos, en el perfil y en Hoy.
  Solo la ve un dueño. Cada paso se da por hecho mirando los datos; no se guarda avance. "Ocultar" queda
  en una cookie de ese dispositivo.
- `emergencia.ts`, `accionesEmergencia.ts`: la ficha de `/mascotas/[id]/emergencia`. Los teléfonos son
  columnas de `pets` (los cambia un dueño, los ve todo miembro) y las alergias salen de los registros
  de salud. No forma parte del carné público.

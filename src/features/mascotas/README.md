Perfil de cada mascota: datos, foto, color de collar, salud y peso.

- `modelo.ts`: tipos, validación y quién puede cambiar qué (la base decide; esto solo pinta).
- `razas.ts`: razas de perro y las más comunes de gato que sugiere el formulario, con sus otros nombres. Se puede escribir una que no esté.
- `datos.ts`: lecturas. `leerMascota(id)` devuelve la mascota y el rol de quien mira.
- `actions.ts`: cambios. Los archivos suben directo desde el navegador (`archivos.ts`)
  porque una server action no admite más de 1 MB.

Perfil de cada mascota: datos, foto, color de collar, salud y peso.

- `modelo.ts`: tipos, validación y quién puede cambiar qué (la base decide; esto solo pinta).
- `datos.ts`: lecturas. `leerMascota(id)` devuelve la mascota y el rol de quien mira.
- `actions.ts`: cambios. Los archivos suben directo desde el navegador (`archivos.ts`)
  porque una server action no admite más de 1 MB.

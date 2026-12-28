Datos de cada persona: borrar la cuenta y la página de privacidad.

- `/ajustes/cuenta` muestra qué pasa con cada mascota antes de confirmar. La regla está en
  `logica.ts` para la pantalla y en `delete_my_account()` para la base, que es la que decide.
- Las mascotas que nadie más cuida se borran con sus archivos. Las compartidas siguen; lo que la
  persona anotó queda como "Exmiembro". Quien es la única dueña de una compartida primero nombra a otra.
- Los archivos se borran desde la app antes que la cuenta: Supabase no deja borrarlos con SQL.
- `/privacidad` debe decir la verdad: si cambia qué se guarda, dónde o por cuánto tiempo, cámbiala
  en el mismo pull request. `PRIVACIDAD_RESPONSABLE` y `PRIVACIDAD_CORREO` salen de las variables
  del servidor, para no publicar datos personales en este repositorio.

# Gastos

Registro de gastos en soles, con el total del mes por categoría y por quien pagó.
Con varias personas en una mascota, también muestra cuánto puso cada una y quién le debe a quién.

- `logica.ts`: montos, meses, sumas y validación. Tiene pruebas.
- `cuentas.ts`: la división en partes iguales y las deudas, en céntimos. Tiene pruebas.
  Va por mascota y por mes. Entran dueños y cuidadores; quien es de solo lectura, solo si se elige.
  Lo que pagó un exmiembro no cuenta. No se guardan pagos: una deuda no se marca como pagada.
- `cuentasGuardadas.ts`: entre quiénes se divide se recuerda en una cookie de cada dispositivo.
- `datos.ts`: lo que leen las páginas de `/gastos/**`.
- El formulario va directo en `/gastos`, con el total del mes arriba y el detalle debajo.
- `actions.ts`: crear, corregir y borrar. Quien decide los permisos es la base.

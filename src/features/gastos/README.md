# Gastos

Registro de gastos en soles, con el total del mes por categoría y por quien pagó.
La V1 no reparte ni calcula deudas.

- `logica.ts`: montos, meses, sumas y validación. Tiene pruebas.
- `datos.ts`: lo que leen las páginas de `/gastos/**`.
- `HojaGasto.tsx`: el formulario sobre la pantalla de Gastos; se abre con `/gastos?anotar=1`.
- `actions.ts`: crear, corregir y borrar. Quien decide los permisos es la base.

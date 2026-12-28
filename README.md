# Manada

Aplicación web instalable para que una familia comparta el cuidado de sus mascotas:
qué toca, quién lo hizo y cuánto se gastó. Pensada para Perú
(español, soles, hora de Lima).

## Cómo correrla

Necesitas Node 22.12 o más nuevo y pnpm 10.

```bash
pnpm install
cp .env.example .env.local   # completa los valores de tu proyecto de Supabase
pnpm dev                     # http://localhost:3000
```

Sin las variables la app igual compila y abre; `/entrar` avisa que falta configurar
el servicio. Las variables `NEXT_PUBLIC_*` se incrustan al compilar.

### Configurar el ingreso en Supabase

1. Aplica las migraciones de `supabase/migrations/`.
2. Authentication > Email Templates: en las plantillas **Magic Link** y
   **Confirm signup** muestra el código `{{ .Token }}` en lugar del enlace.
3. Authentication > Providers > Email: largo del código, **6**.
4. Authentication > URL Configuration: agrega `https://tu-dominio/auth/callback**`
   (y `http://localhost:3000/auth/callback**`) a las URLs de redirección.
5. Authentication > Providers > Google: actívalo con las credenciales de Google Cloud.
6. Para correos reales configura un SMTP propio; el de fábrica solo escribe a tu equipo.

Para abrir la app a familias reales y medir si la usan, sigue [docs/piloto.md](docs/piloto.md).

### Supabase en tu computadora

Con Docker encendido no necesitas un proyecto en la nube:

```bash
npx supabase@3.7.0 start    # muestra la URL y la clave publicable para .env.local
npx supabase@3.7.0 db reset # vuelve a aplicar las migraciones
```

Los correos con el código llegan a http://localhost:54324.

## Carpetas

```
src/
  app/
    (publico)/        portada, /entrar, /invitacion/[token]
    (app)/            /hoy (calendario), /mascotas, /gastos, /ajustes (con sesión)
    bienvenida/       pide el nombre la primera vez
    auth/callback/    último paso del ingreso
    manifest.ts
  features/           una carpeta por área, para trabajar en paralelo
    mascotas/  cuidados/  miembros/  gastos/  avisos/
  components/         piezas compartidas (Button, Field, Sheet, Collar…)
  lib/                supabase/, fechas, moneda, rutas, env
  proxy.ts            renueva la sesión y redirige (no es la barrera de acceso)
e2e/                  pruebas de navegador
supabase/             base de datos y sus pruebas
```

## Comandos

| Comando          | Qué hace                                        |
| ---------------- | ----------------------------------------------- |
| `pnpm dev`       | servidor de desarrollo                          |
| `pnpm build`     | compila para producción                         |
| `pnpm start`     | sirve lo compilado                              |
| `pnpm lint`      | ESLint                                          |
| `pnpm typecheck` | tipos de rutas y TypeScript                     |
| `pnpm test`      | pruebas unitarias (Vitest)                      |
| `pnpm test:e2e`  | pruebas de navegador (Playwright)               |
| `pnpm test:db`   | esquema y permisos; usa Postgres y las variables `PG*` |

## Reglas para quien agrega pantallas

Las convenciones completas están en [AGENTS.md](AGENTS.md).

- Cada página y server action privada llama a `requireUser()`
  (`src/lib/supabase/server.ts`). El proxy solo redirige.
- Las fechas son texto `"YYYY-MM-DD"`; usa `src/lib/fechas.ts`, no `new Date("…")`.
- El dinero se muestra con `formatSoles` (`src/lib/moneda.ts`).
- Las rutas que vienen de la URL pasan por `rutaSegura` (`src/lib/rutas.ts`).
- Si agregas una sección privada, súmala a `RUTAS_PRIVADAS`
  (`src/lib/supabase/proxy.ts`).

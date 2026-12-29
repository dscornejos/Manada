# Cómo se trabaja en Manada

App web instalable para compartir el cuidado de mascotas. Next.js 16 y Supabase. Todo el texto
para personas va en español, de tú, con frases cortas. Este repositorio es público: nunca subas
claves, correos ni datos reales.

## Alcance

Solo la V1: perfil de la mascota, cuidados con recordatorios, cuidado compartido con roles,
gastos simples, carné de vacunas para compartir y bitácora de síntomas. Quedan fuera dieta diaria, IA, WhatsApp, red social, pagos y división de deudas.
Lo que parezca útil pero no esté pedido se propone; no se construye.

## Cada parte en su carpeta

| Parte | Carpeta | Rutas |
| --- | --- | --- |
| Mascotas, salud, peso y carné | `src/features/mascotas` | `/mascotas/**`, `/carne/[token]` |
| Síntomas | `src/features/sintomas` | `/sintomas/nuevo`, `/mascotas/[id]/sintomas/**` |
| Cuidados, Hoy y calendario | `src/features/cuidados` | `/hoy`, `/calendario`, `/cuidados/**` |
| Invitaciones y roles | `src/features/miembros` | `/invitacion/[token]`, `/mascotas/[id]/personas` |
| Gastos | `src/features/gastos` | `/gastos/**` |
| Instalación y avisos | `src/features/avisos` | `/ajustes/avisos`, `/api/recordatorios`, `public/sw.js` |
| Cuenta y privacidad | `src/features/cuenta` | `/ajustes/cuenta`, `/privacidad`, `/cuenta-borrada` |

- Las páginas en `src/app` solo cargan datos y componen piezas de su carpeta.
- Trabaja en una rama propia y abre un pull request. No edites la carpeta de otra parte.
- `src/components` y `src/lib` son compartidos: agrega, pero no cambies lo que ya usan otros.
- Las migraciones publicadas no se editan. Un cambio de esquema es una migración nueva y pequeña,
  con su prueba en `supabase/tests` y los tipos regenerados.

## Base de datos

- Los permisos viven en `supabase/migrations/*_permisos.sql`. La pantalla oculta lo que un rol no
  puede hacer, pero quien decide es la base.
- Dueño: todo. Cuidador: marca cuidados, cambia planes, agrega registros y corrige los propios.
  Solo lectura: ve todo, incluidos los gastos, y no cambia nada.
- Un acceso puede tener fecha de inicio y fin (`pet_members.starts_on` y `ends_on`, en hora de Lima).
  El límite vive en `private.my_pets(roles)`: toda política o función nueva decide con ella, nunca
  con `pet_members`, que también guarda a quien ya terminó o aún no empieza.
- Se usan funciones, no escrituras directas, para: `create_pet`, `create_invitation`,
  `preview_invitation`, `accept_invitation`, `complete_care_event`, `reopen_care_event`,
  `register_push_subscription`, `leave_pet`, `delete_my_account` y `create_pet_card`.
- El carné se lee sin cuenta con `read_pet_card`. Lo que devuelve es público para quien tenga el
  link: no le agregues datos sin decidirlo con el dueño del proyecto, y actualiza `/privacidad`.
- `complete_care_event` devuelve cómo quedó el evento. Si otra persona lo marcó antes, muestra su
  nombre; no es un error.
- Un cuidado se termina con `active = false`. Borrar el plan borra su historial.
- Un `update` o `delete` sin permiso no da error: afecta cero filas. Pide `.select("id")` y revisa.
- Si `created_by` o `done_by` apunta a alguien que ya no ves en `profiles`, muestra "Exmiembro".
- Archivos: bucket privado `pets`, ruta `<pet_id>/<uuid>.<ext>`, siempre con URL firmada.
- Errores propios (`last_owner`, `invitation_invalid`, `assignee_not_allowed`, `payer_not_member`,
  `not_latest_event`) llegan en `error.message`; tradúcelos a una frase que diga qué hacer.
- La función interna `private.refresh_care_events()` corre cada noche y los recordatorios, cada 15
  minutos: son tareas de `pg_cron`. Ver `src/features/avisos/README.md`.

## Código

- Toda página y server action privada llama a `requireUser()`. El proxy no protege.
- Toda server action que cambia algo llama a `revalidatePath`: el navegador recuerda 30 segundos lo
  recién visto (`staleTimes` en `next.config.ts`).
- Valida la entrada con zod en el servidor. Ante un error, conserva lo que la persona escribió.
- Fechas: texto `"YYYY-MM-DD"` y `src/lib/fechas.ts`. Dinero: `src/lib/moneda.ts`.
- La clave secreta de Supabase solo se usa en el servidor y nunca con el prefijo `NEXT_PUBLIC_`.
- Usa los colores y tamaños del tema en `src/app/globals.css`; no escribas valores sueltos.

## Una parte está terminada cuando

- [ ] Funciona de punta a punta con el Supabase local, con los tres roles.
- [ ] Tiene estado vacío, de carga y de error.
- [ ] Se usa con teclado, con foco visible, etiquetas reales y contraste 4.5:1.
- [ ] Se ve bien en 390 y 1280 de ancho, sin errores en la consola.
- [ ] Tiene pruebas unitarias de su lógica y una de navegador de su camino principal.
- [ ] Pasan `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:db`, `pnpm build` y `pnpm test:e2e`.

Los criterios de cierre se adaptaron de
[APP_Builder_MAC](https://github.com/dscornejos/APP_Builder_MAC), en versión ligera.

## Entorno local

```bash
npx supabase@3.7.0 start -x studio,imgproxy,logflare,vector,realtime,edge-runtime,supavisor
PGHOST=127.0.0.1 PGPORT=54322 PGUSER=postgres PGPASSWORD=postgres pnpm test:db
npx supabase@3.7.0 gen types --local --schema public > src/lib/supabase/database.types.ts
```

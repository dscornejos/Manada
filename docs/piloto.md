# Piloto: publicar y medir

Para 20 a 50 familias. La versión publicada está en https://manada-eight.vercel.app.

## Antes de invitar a la primera familia

En este orden. Lo que falte bloquea el piloto, salvo que diga otra cosa.

1. **Base de datos.** Aplica todas las migraciones de `supabase/migrations/` y luego
   `supabase/seed.sql`.
2. **Correo propio.** El servicio de fábrica de Supabase solo escribe a las personas de tu equipo y
   envía 2 correos por hora ([límites](https://supabase.com/docs/guides/auth/auth-smtp)): ninguna
   familia recibiría su código. Configura un SMTP en Authentication > SMTP y usa el mismo en las
   variables `SMTP_*`. Con SMTP propio el límite empieza en 30 por hora; súbelo en Authentication >
   Rate Limits antes de invitar a muchas personas el mismo día.
3. **Ingreso.** Los pasos de "Configurar el ingreso en Supabase" del [README](../README.md). Prueba
   Google también desde la app instalada en un iPhone.
4. **Variables en Vercel.** Todas las de `.env.example`. `PRIVACIDAD_RESPONSABLE` y
   `PRIVACIDAD_CORREO` son obligatorias aquí: sin ellas `/privacidad` no dice a quién escribirle.
   Las `NEXT_PUBLIC_*` se incrustan al compilar, así que después hay que volver a desplegar.
   En Settings > Functions, elige la región más cercana a la de Supabase: `/hoy` hace varias
   consultas seguidas. Un proyecto nuevo usa Washington (`iad1`).
5. **Recordatorios.** Guarda los dos secretos en Vault, como explica
   [avisos](../src/features/avisos/README.md).
6. **Copias de seguridad.** El plan gratis de Supabase no las hace. Activa
   [las cifradas](../supabase/copias/README.md) y prueba restaurar una.
7. **Plantillas de salud.** Ningún veterinario las revisó y la app lo dice. No bloquea, pero
   consigue esa revisión antes de invitar a desconocidos.

El plan gratis de Supabase pausa un proyecto con poca actividad durante 7 días. Revísalo si el
piloto se detiene unos días.

## Prueba de humo

Con dos celulares, un iPhone y un Android, y dos cuentas que no sean del equipo de Supabase:

- [ ] Entrar con el código del correo y, en la otra cuenta, con Google.
- [ ] Crear una mascota, invitar a la otra persona y aceptar.
- [ ] Instalar la app y activar los avisos en los dos.
- [ ] Crear un cuidado con hora dentro de 20 minutos. El aviso llega a los dos.
- [ ] Marcarlo en uno. En el otro aparece quién lo hizo.
- [ ] `select status_code, created from net._http_response order by created desc limit 5;` da 200.
- [ ] Borrar una de las cuentas.

## Cada día del piloto

Nada avisa si los recordatorios fallan, y Vercel gratis guarda los registros solo 1 hora. Mira en el
SQL Editor:

```sql
-- Avisos que no salieron en las últimas 24 horas. Lo normal es que no haya filas.
select channel, status, error, count(*) from public.reminder_deliveries
where status <> 'sent' and created_at between now() - interval '1 day' and now() - interval '1 hour'
group by 1, 2, 3;
-- Últimas respuestas de la app: todas deben ser 200.
select status_code, error_msg, created from net._http_response order by created desc limit 10;
```

## La medida

Una sola: **cuántas familias marcan un cuidado al menos 4 días por semana después de un mes**. En
Supabase > SQL Editor:

```sql
select * from private.weekly_usage(8);
```

Sale una fila por semana, de lunes a domingo en hora de Lima, y solo totales:

| Columna | Qué cuenta |
| --- | --- |
| `en_curso` | `true` si la semana no termina: sus números van a subir |
| `familias` | Las que ya tenían una mascota en Manada |
| `marcaron` | Marcaron algo como hecho al menos un día |
| `cumplen` | Marcaron en 4 días distintos o más |
| `tenian_4_dias` | Les tocaba algo en 4 días o más |
| `familias_con_un_mes` | Empezaron al menos 28 días antes |
| `cumplen_con_un_mes` | De esas, las que cumplen. **Este es el número** |

- Una familia son las mascotas unidas por alguna persona dueña. Un paseador no une dos casas.
- Cuenta el día en que se marcó. Poner al día cinco cuidados un domingo es un solo día. Omitir no cuenta.
- Si `tenian_4_dias` es bajo, el problema no es el hábito: esas familias no tienen cuidados
  frecuentes y no pueden cumplir. Pídeles agregar uno diario, como Paseo o Limpiar el arenero.
- Usa las mascotas y los dueños de hoy. Anota el resultado cada lunes: si alguien borra su mascota
  o su cuenta, las semanas pasadas también cambian.
- Las cuentas de prueba también cuentan. Bórralas antes de empezar.

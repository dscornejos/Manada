# Copias de seguridad

El plan gratis de Supabase no hace copias. Estas corren en GitHub Actions desde un repositorio
**privado** aparte (`manada-copias`), porque este es público.

- Cada día a las 03:23 de Lima: cuentas y datos. Los domingos, también fotos y adjuntos.
- Cada copia va cifrada (AES-256) y se borra a los 30 días, como dice `/privacidad`.
- Si una falla, GitHub le escribe a quien activó la tarea.
- No incluye sesiones ni los secretos de Vault: tras restaurar, todos vuelven a entrar y hay que
  repetir los pasos de `src/features/avisos/README.md`.
- GitHub gratis guarda 500 MB: alcanza mientras las fotos sumen unos 90 MB. Después, las copias
  empezarán a fallar y habrá que elegir otro lugar para las fotos.

## Activarlas

1. En el repositorio privado: `copiar.sh` en la raíz y `copias.yml` en `.github/workflows/`.
2. En Settings > Secrets and variables > Actions, tres secretos:
   - `BASE_URL`: Supabase > Connect > Session pooler, con la contraseña de la base.
   - `CLAVE_COPIA`: una contraseña de 20 caracteres o más. Guárdala también fuera de GitHub: sin
     ella nadie puede abrir las copias.
   - `SUPABASE_SECRET_KEY`: Supabase > Project Settings > API keys.
3. En la pestaña Variables, `SUPABASE_URL`: `https://<ref>.supabase.co`.
4. Actions > Copia de seguridad > Run workflow, y revisa que termine en verde.

Al cambiar `copiar.sh` aquí, cópialo también allá.

## Restaurar

1. Descarga la copia desde Actions y descomprime el `.zip`.
2. Crea un proyecto nuevo de Supabase y aplica las migraciones de este repositorio, sin `seed.sql`.
3. Con `psql` 17 instalado, define `BASE_URL`, `CLAVE_COPIA`, `SUPABASE_URL` y
   `SUPABASE_SECRET_KEY` del proyecto nuevo y corre `bash supabase/copias/restaurar.sh <copia>`.
4. Las copias diarias no traen fotos. Súbelas desde la del último domingo:
   `SOLO_ARCHIVOS=1 bash supabase/copias/restaurar.sh <copia del domingo>`.

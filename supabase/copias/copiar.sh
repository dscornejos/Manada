#!/usr/bin/env bash
# Copia cifrada de Manada: cuentas, datos y, si se pide, fotos y adjuntos.
# Uso: copiar.sh <carpeta de salida>
#   BASE_URL     conexión de Postgres (Session pooler de Supabase)
#   CLAVE_COPIA  contraseña con la que se cifra; sin ella la copia no se puede abrir
#   CON_ARCHIVOS=1 incluye fotos y adjuntos; necesita SUPABASE_URL y SUPABASE_SECRET_KEY
set -euo pipefail
umask 077

salida=${1:?Falta la carpeta de salida}
: "${BASE_URL:?Falta BASE_URL}" "${CLAVE_COPIA:?Falta CLAVE_COPIA}"
[ "${#CLAVE_COPIA}" -ge 20 ] || { echo "CLAVE_COPIA debe tener al menos 20 caracteres" >&2; exit 1; }
trabajo=$(mktemp -d)
trap 'rm -rf "$trabajo"' EXIT
copia="$trabajo/copia"
mkdir -p "$copia/archivos" "$salida"

consulta() { psql "$BASE_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }

# El esquema sale del repositorio; aquí va solo como referencia.
pg_dump "$BASE_URL" --schema-only --no-owner --no-privileges -n public -n private -f "$copia/esquema.sql"
# Sesiones, claves y códigos de ingreso quedan fuera: después de restaurar, cada quien vuelve a entrar.
pg_dump "$BASE_URL" --data-only --no-owner --no-privileges \
  -t auth.users -t auth.identities -t 'public.*' -f "$copia/datos.sql"
grep -q 'PostgreSQL database dump complete' "$copia/datos.sql"
consulta "select version from supabase_migrations.schema_migrations order by 1" > "$copia/migraciones.txt"
consulta "select count(*) from auth.users" > "$copia/cuentas.txt"
consulta "select name || E'\t' || coalesce(owner_id, '') from storage.objects where bucket_id = 'pets' order by name" \
  > "$copia/lista-de-archivos.tsv"

if [ "${CON_ARCHIVOS:-}" = 1 ]; then
  : "${SUPABASE_URL:?Falta SUPABASE_URL}" "${SUPABASE_SECRET_KEY:?Falta SUPABASE_SECRET_KEY}"
  # En un archivo, para que la clave no aparezca en la lista de procesos.
  printf 'apikey: %s\nAuthorization: Bearer %s\n' "$SUPABASE_SECRET_KEY" "$SUPABASE_SECRET_KEY" > "$trabajo/cabeceras"
  while IFS=$'\t' read -r nombre _; do
    [[ "$nombre" =~ ^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$ ]] || { echo "Nombre inesperado; se omite" >&2; continue; }
    mkdir -p "$copia/archivos/${nombre%/*}"
    if ! curl -fsS --retry 3 -H @"$trabajo/cabeceras" -o "$copia/archivos/$nombre" \
        "$SUPABASE_URL/storage/v1/object/pets/$nombre"; then
      # Quizá lo borraron mientras se copiaba; si sigue ahí, la copia está incompleta.
      [ "$(consulta "select count(*) from storage.objects where bucket_id = 'pets' and name = '$nombre'")" = 0 ] \
        || { echo "No se pudo copiar un archivo" >&2; exit 1; }
      rm -f "$copia/archivos/$nombre"
    fi
  done < "$copia/lista-de-archivos.tsv"
fi

destino="$salida/manada-$(date -u +%Y-%m-%d-%H%M).tar.gz.gpg"
tar -C "$trabajo" -czf "$trabajo/copia.tar.gz" copia
gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
  --symmetric --cipher-algo AES256 -o "$destino" "$trabajo/copia.tar.gz" 3<<<"$CLAVE_COPIA"
# Una copia que no se abre no sirve: se comprueba antes de guardarla.
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d "$destino" 3<<<"$CLAVE_COPIA" \
  | cmp - "$trabajo/copia.tar.gz"
echo "Copia lista: $(basename "$destino") ($(du -h "$destino" | cut -f1), $(cat "$copia/cuentas.txt") cuentas)"

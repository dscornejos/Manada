#!/usr/bin/env bash
# Restaura una copia en un proyecto de Supabase NUEVO, con las migraciones ya aplicadas.
# Uso: restaurar.sh <copia.tar.gz.gpg>
#   SOLO_ARCHIVOS=1 agrega a lo ya restaurado las fotos y adjuntos de otra copia
#   BASE_URL, CLAVE_COPIA y, si la copia trae archivos, SUPABASE_URL y SUPABASE_SECRET_KEY
set -euo pipefail
umask 077

origen=${1:?Falta la copia}
: "${BASE_URL:?Falta BASE_URL}" "${CLAVE_COPIA:?Falta CLAVE_COPIA}"
trabajo=$(mktemp -d)
trap 'rm -rf "$trabajo"' EXIT
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d "$origen" 3<<<"$CLAVE_COPIA" \
  | tar -C "$trabajo" -xz
copia="$trabajo/copia"
consulta() { psql "$BASE_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }

if [ "${SOLO_ARCHIVOS:-}" != 1 ]; then
  [ "$(consulta "select (select count(*) from auth.users) + (select count(*) from public.pets)")" = 0 ] \
    || { echo "Esa base ya tiene cuentas o mascotas. Usa un proyecto nuevo." >&2; exit 1; }
  diff <(consulta "select version from supabase_migrations.schema_migrations order by 1") "$copia/migraciones.txt" \
    || { echo "Las migraciones no son las mismas que en la copia." >&2; exit 1; }

  # Sin disparadores: los datos ya están completos y no hay que volver a crear cuidados ni perfiles.
  # En una sola transacción: o entra todo, o no cambia nada.
  psql "$BASE_URL" -X -q -v ON_ERROR_STOP=1 --single-transaction -o /dev/null \
    -c 'truncate public.care_templates' \
    -c 'set session_replication_role = replica' \
    -f "$copia/datos.sql"
fi

subidos=0
if [ -n "$(find "$copia/archivos" -type f -print -quit)" ]; then
  : "${SUPABASE_URL:?Falta SUPABASE_URL}" "${SUPABASE_SECRET_KEY:?Falta SUPABASE_SECRET_KEY}"
  printf 'apikey: %s\nAuthorization: Bearer %s\n' "$SUPABASE_SECRET_KEY" "$SUPABASE_SECRET_KEY" > "$trabajo/cabeceras"
  while IFS=$'\t' read -r nombre duena; do
    [ -f "$copia/archivos/$nombre" ] || continue
    # Lo que ya no usa ninguna mascota se borró a propósito: no vuelve.
    [ "$(consulta "select exists (select 1 from public.pets where photo_path = '$nombre')
      or exists (select 1 from public.health_records where attachment_path = '$nombre')
      or exists (select 1 from public.symptoms where photo_path = '$nombre')")" = t ] || continue
    case "$nombre" in *.jpg) tipo=image/jpeg ;; *.png) tipo=image/png ;; *.webp) tipo=image/webp ;; *) tipo=application/pdf ;; esac
    curl -fsS --retry 3 -o /dev/null -H @"$trabajo/cabeceras" -H "Content-Type: $tipo" -H 'x-upsert: true' \
      --data-binary @"$copia/archivos/$nombre" "$SUPABASE_URL/storage/v1/object/pets/$nombre"
    # Quien subió el archivo conserva el permiso de borrarlo.
    [ -z "$duena" ] || consulta "update storage.objects set owner_id = '$duena' where bucket_id = 'pets' and name = '$nombre'" >/dev/null
    subidos=$((subidos + 1))
  done < "$copia/lista-de-archivos.tsv"
fi
echo "Restaurado: $(consulta "select count(*) from auth.users") cuentas, $(consulta "select count(*) from public.pets") mascotas, $subidos archivos"

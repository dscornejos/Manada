#!/usr/bin/env bash
# Prueba migraciones y permisos en una base temporal de Postgres 15 o superior.
# Usa las variables PG* (PGHOST, PGUSER...) para conectarse a un servidor local.
set -euo pipefail
cd "$(dirname "$0")"
db="manada_test_$$"
createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT
run() { psql -X -q -v ON_ERROR_STOP=1 -d "$db" -o /dev/null -f "$1"; }
run entorno.sql
for f in ../migrations/*.sql; do run "$f"; done
if [ -f ../seed.sql ]; then run ../seed.sql; fi
for f in *_test.sql; do run "$f"; echo "ok  $f"; done

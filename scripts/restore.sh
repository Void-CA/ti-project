#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

FILE="${1:-}"
if [[ -z "$FILE" ]]; then
  echo "Uso: $0 backups/ciberlab_YYYYMMDD_HHMMSS.dump"
  exit 1
fi

if [[ ! -f "$FILE" ]]; then
  echo "No existe el archivo: $FILE"
  exit 1
fi

POSTGRES_USER="${POSTGRES_USER:-ciberlab}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-ciberlab_dev}"
RESTORE_DB="${RESTORE_DB:-ciberlab_restore}"

echo "Restaurando $FILE en la base $RESTORE_DB..."
docker compose exec -T \
  -e PGPASSWORD="$POSTGRES_PASSWORD" \
  db dropdb -U "$POSTGRES_USER" --if-exists "$RESTORE_DB"

docker compose exec -T \
  -e PGPASSWORD="$POSTGRES_PASSWORD" \
  db createdb -U "$POSTGRES_USER" "$RESTORE_DB"

docker compose exec -T \
  -e PGPASSWORD="$POSTGRES_PASSWORD" \
  db pg_restore -U "$POSTGRES_USER" -d "$RESTORE_DB" --no-owner --no-privileges < "$FILE"

echo "Conteo de filas restauradas:"
docker compose exec -T \
  -e PGPASSWORD="$POSTGRES_PASSWORD" \
  db psql -U "$POSTGRES_USER" -d "$RESTORE_DB" -c \
  "select 'locations' as tabla, count(*) from \"Location\" union all select 'readings', count(*) from \"Reading\" union all select 'alerts', count(*) from \"Alert\";"

echo "Restauracion completada en $RESTORE_DB."

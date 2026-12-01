#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

mkdir -p backups
TS="$(date +%Y%m%d_%H%M%S)"
FILE="backups/ciberlab_${TS}.dump"

POSTGRES_USER="${POSTGRES_USER:-ciberlab}"
POSTGRES_DB="${POSTGRES_DB:-ciberlab}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-ciberlab_dev}"

echo "Generando backup de ${POSTGRES_DB}..."
docker compose exec -T \
  -e PGPASSWORD="$POSTGRES_PASSWORD" \
  db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$FILE"

sha256sum "$FILE" > "$FILE.sha256"

echo "Backup creado: $FILE"
echo "Checksum    : $FILE.sha256"

#!/bin/bash
# Backup PostgreSQL database for AI Chat Platform.
# Usage: ./backup.sh [output_dir]
# Requires: PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD in env or .env.

set -e
OUTPUT_DIR="${1:-./backups}"
STAMP=$(date +%Y%m%d_%H%M%S)
FILE="$OUTPUT_DIR/ai_chat_platform_$STAMP.sql.gz"

mkdir -p "$OUTPUT_DIR"

if command -v pg_dump >/dev/null 2>&1; then
  pg_dump "${PGDATABASE:-ai_chat_platform}" \
    -h "${PGHOST:-localhost}" \
    -p "${PGPORT:-5432}" \
    -U "${PGUSER:-postgres}" \
    --no-owner --no-acl \
  | gzip > "$FILE"
  echo "Backup written: $FILE"
else
  echo "pg_dump not found. Install PostgreSQL client tools."
  exit 1
fi

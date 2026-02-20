#!/bin/bash
# Restore PostgreSQL database from a backup.
# Usage: ./restore.sh <path_to_backup.sql.gz>
# Requires: PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD in env.

set -e
BACKUP="$1"
if [ -z "$BACKUP" ] || [ ! -f "$BACKUP" ]; then
  echo "Usage: $0 <path_to_backup.sql.gz>"
  exit 1
fi

if command -v psql >/dev/null 2>&1 && command -v gunzip >/dev/null 2>&1; then
  gunzip -c "$BACKUP" | psql \
    -h "${PGHOST:-localhost}" \
    -p "${PGPORT:-5432}" \
    -U "${PGUSER:-postgres}" \
    -d "${PGDATABASE:-ai_chat_platform}" \
    --set ON_ERROR_STOP=1
  echo "Restore completed from $BACKUP"
else
  echo "psql and gunzip required."
  exit 1
fi

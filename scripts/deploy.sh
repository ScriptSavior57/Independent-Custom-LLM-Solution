#!/bin/bash
# Example deploy script - adjust for your host (single server or CI).
# Usage: ./deploy.sh

set -e
cd "$(dirname "$0")/.."

echo "=== Pull latest ==="
git pull origin main  # or your branch

echo "=== Backend ==="
cd backend
npm ci --only=production
# Run migrations if you have a runner, e.g. node scripts/runMigrations.js
cd ..

echo "=== Docker (optional) ==="
if command -v docker-compose >/dev/null 2>&1; then
  docker-compose build --no-cache
  docker-compose up -d
  echo "Containers started. Run migrations manually if needed."
else
  echo "Start backend with: cd backend && NODE_ENV=production node server.js"
  echo "Serve frontend build from frontend/dist (e.g. nginx)."
fi

echo "=== Done ==="

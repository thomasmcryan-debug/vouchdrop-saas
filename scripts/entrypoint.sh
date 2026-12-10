#!/bin/sh
set -eu

if [ -n "${DATABASE_URL:-}" ]; then
  echo "[vouchdrop-boot] Running idempotent database migrations..."
  node db/migrate.js
else
  echo "[vouchdrop-boot] DATABASE_URL not set; starting with in-memory store."
fi

exec node src/server.js

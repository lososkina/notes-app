#!/bin/sh
# Старт API: актуализировать схему БД, при необходимости один раз заполнить демо-данными,
# затем запустить сервер. SEED_ON_START=1 включает сид (нужен только при первом деплое).
set -e

echo "[entrypoint] prisma db push"
npx prisma db push --skip-generate

if [ "${SEED_ON_START:-0}" = "1" ]; then
  echo "[entrypoint] SEED_ON_START=1 — заполняю демо-данные"
  node prisma/seed.js
else
  echo "[entrypoint] SEED_ON_START не задан — данные не трогаю"
fi

exec node src/index.js

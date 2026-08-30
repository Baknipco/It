#!/bin/sh
# NIPCO CMMS — نقطه ورود Backend
# 1) صبر برای آماده‌شدن PostgreSQL
# 2) ساخت/اعمال Migration (اگر پوشه migration خالی بود، از schema تولید می‌شود)
# 3) اجرای Seed (فقط اگر کاربر Admin وجود نداشته باشد)
# 4) اجرای سرور NestJS
set -e

echo "[nipco] انتظار برای PostgreSQL ..."
npx prisma db execute --schema "$PRISMA_SCHEMA" --stdin <<'SQL' || sleep 5
SELECT 1;
SQL

if [ ! -d "$(dirname "$PRISMA_SCHEMA")/migrations" ] || [ -z "$(ls -A "$(dirname "$PRISMA_SCHEMA")/migrations" 2>/dev/null)" ]; then
  echo "[nipco] تولید Migration اولیه از schema ..."
  mkdir -p "$(dirname "$PRISMA_SCHEMA")/migrations/0001_init"
  npx prisma migrate diff --from-empty --to-schema-datamodel "$PRISMA_SCHEMA" --script \
    > "$(dirname "$PRISMA_SCHEMA")/migrations/0001_init/migration.sql"
  echo 'INSERT INTO "_prisma_migrations" (id, checksum, migration_name, applied_steps_count, finished_at) VALUES (gen_random_uuid(), '"'"'manual'"'"', '"'"'0001_init'"'"', 1, now()) ON CONFLICT DO NOTHING;' \
    > "$(dirname "$PRISMA_SCHEMA")/migrations/0001_init/_note.sql" || true
fi

echo "[nipco] اعمال Migration ها ..."
npx prisma migrate deploy --schema "$PRISMA_SCHEMA" || \
  npx prisma db push --schema "$PRISMA_SCHEMA" --accept-data-loss=false

echo "[nipco] اجرای Seed (در صورت نیاز) ..."
npx ts-node "$SEED_FILE" || node ./dist/database-seed.js || true

echo "[nipco] اجرای سرور ..."
exec node dist/main.js

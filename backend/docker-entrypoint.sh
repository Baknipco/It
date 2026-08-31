#!/bin/sh
# NIPCO CMMS — نقطه ورود Backend
# 1) صبر برای آماده‌شدن PostgreSQL
# 2) ساخت Migration اولیه از schema (فقط اگر پوشه migrations خالی باشد)
# 3) اعمال Migrationها
# 4) اجرای Seed (فقط اگر کاربر admin وجود نداشته باشد — خود Seed هم Idempotent است)
# 5) اجرای سرور NestJS
set -e

SCHEMA_DIR=$(dirname "$PRISMA_SCHEMA")

echo "[nipco] انتظار برای PostgreSQL ..."
for i in $(seq 1 30); do
  if npx prisma db execute --schema "$PRISMA_SCHEMA" --stdin >/dev/null 2>&1 <<'SQL'
SELECT 1;
SQL
  then
    echo "[nipco] دیتابیس آماده است."
    break
  fi
  sleep 2
done

if [ ! -d "$SCHEMA_DIR/migrations" ] || [ -z "$(ls -A "$SCHEMA_DIR/migrations" 2>/dev/null)" ]; then
  echo "[nipco] پوشه migrations خالی است — تولید Migration اولیه از schema ..."
  mkdir -p "$SCHEMA_DIR/migrations/0001_init"
  npx prisma migrate diff --from-empty --to-schema-datamodel "$PRISMA_SCHEMA" --script \
    > "$SCHEMA_DIR/migrations/0001_init/migration.sql"
fi

echo "[nipco] اعمال Migrationها ..."
npx prisma migrate deploy --schema "$PRISMA_SCHEMA" || {
  echo "[nipco] migrate deploy ناموفق بود — تلاش با db push ..."
  npx prisma db push --schema "$PRISMA_SCHEMA"
}

echo "[nipco] اجرای Seed (در صورت نیاز) ..."
npx ts-node --transpile-only "$SEED_FILE" || echo "[nipco] هشدار: Seed اجرا نشد (ممکن است قبلاً اجرا شده باشد)."

echo "[nipco] اجرای سرور NestJS ..."
exec node dist/main.js

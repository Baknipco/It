# NIPCO CMMS — Backend (NestJS + Prisma + PostgreSQL)
# کانتکست build = روت پروژه (مطابق docker-compose)
# نکته: چون backend/package-lock.json در مخزن نیست، از npm install استفاده می‌شود.

FROM node:20-alpine AS build
WORKDIR /app
COPY backend/package.json ./
RUN npm install --no-audit --no-fund
COPY backend/tsconfig.json backend/nest-cli.json ./
COPY backend/src ./src
COPY database ./database
RUN npx prisma generate --schema ./database/prisma/schema.prisma
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
# وابستگی‌های کامل (شامل prisma CLI و ts-node) — entrypoint برای Migration و Seed به آن‌ها نیاز دارد
# NODE_ENV=production به‌تنهایی devDeps را حذف می‌کند؛ --include=dev الزامی است
COPY backend/package.json ./
RUN npm install --include=dev --no-audit --no-fund && npm cache clean --force
# schema + seed کپی و Prisma Client برای runtime تولید می‌شود
COPY database ./database
RUN npx prisma generate --schema ./database/prisma/schema.prisma
COPY backend/docker-entrypoint.sh ./docker-entrypoint.sh
COPY --from=build /app/dist ./dist
RUN chmod +x ./docker-entrypoint.sh
ENV PRISMA_SCHEMA=/app/database/prisma/schema.prisma
ENV SEED_FILE=/app/database/prisma/seed.ts
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]

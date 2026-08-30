# NIPCO CMMS — Backend (NestJS + Prisma + PostgreSQL)
# کانتکست build = روت پروژه (مطابق docker-compose)
FROM node:20-alpine AS build
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig.json backend/nest-cli.json ./
COPY backend/src ./src
COPY database ./database
RUN npx prisma generate --schema ./database/prisma/schema.prisma
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/docker-entrypoint.sh ./docker-entrypoint.sh
COPY --from=build /app/dist ./dist
COPY --from=build /app/database ./database
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
RUN chmod +x ./docker-entrypoint.sh
ENV PRISMA_SCHEMA=/app/database/prisma/schema.prisma
ENV SEED_FILE=/app/database/prisma/seed.ts
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]

# Multi-stage: установка зависимостей + prisma generate -> runtime.
# Сборка: docker build -t notes-api ./server (из каталога notes-app)

# ---- Этап 1: зависимости и генерация Prisma Client ----
FROM node:24-alpine AS deps
WORKDIR /app

# Prisma на Alpine нужен openssl
RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

# ---- Этап 2: runtime ----
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

RUN apk add --no-cache openssl

COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./
COPY prisma ./prisma
COPY src ./src
COPY healthcheck.mjs ./healthcheck.mjs
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh && mkdir -p /app/uploads

EXPOSE 4000

# На старте: prisma db push, сид только при SEED_ON_START=1 (первый деплой), затем API.
# DATABASE_URL/JWT_SECRET/SEED_ON_START приходят из docker-compose*.yml.
CMD ["./docker-entrypoint.sh"]
